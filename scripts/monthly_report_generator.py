"""
╔══════════════════════════════════════════════════════════════════════════════╗
║          ALCOHOL SALES — MONTHLY PERFORMANCE REPORT RUNNER                   ║
║                                                                              ║
║  HOW TO USE:                                                                 ║
║  1. Update the CONFIG section below with the month you are reporting         ║
║  2. Make sure your master data file is up to date (see DATA FORMAT below)    ║
║  3. Run:  python3 monthly_report.py                                          ║
║  4. Output Excel will be written to OUTPUT_DIR                               ║
║                                                                              ║
║  DATA FORMAT (master Excel file — 4 sheets):                                 ║
║  ─────────────────────────────────────────                                   ║
║  Sheet "Rep_Data":                                                           ║
║    Region | Territory | Rep | Year | Month | Target | Actual                 ║
║    Month as integer: 1=Jan, 2=Feb, ..., 12=Dec                               ║
║                                                                              ║
║  Sheet "SKU_Data":                                                           ║
║    Region | Territory | Rep | SKU | Year | Month | Volume                    ║
║                                                                              ║
║  Sheet "Dealer_Data":                                                        ║
║    Region | Territory | Rep | Distributor | Year | Month | Target | Actual   ║
║                                                                              ║
║  Sheet "Distributor_Collections":                                            ║
║    Region | Territory | Rep | Distributor | Year | Month | Sales | Collections ║
║    Sales = Deliveries to distributor                                         ║
║    Collections = Payments received from distributor                          ║
║                                                                              ║
║  QUARTER LOGIC:                                                              ║
║    Q1 = Jan–Mar  |  Q2 = Apr–Jun  |  Q3 = Jul–Sep  |  Q4 = Oct–Dec           ║
║    Baseline = last month of prior quarter (or Dec of prior year for Q1)      ║
╚══════════════════════════════════════════════════════════════════════════════╝
"""

# ============================================================
# IMPORTS & DEPENDENCIES
# ============================================================
# Purpose: Load core data processing libraries (pandas, numpy), Excel formatting
# tools (openpyxl), optional PowerPoint presentation engines (python-pptx), and
# plotting libraries (matplotlib).
# Logic: Checks module availability gracefully so Excel reports can generate even
# if python-pptx or matplotlib are absent.
# ============================================================

import pandas as pd
import numpy as np
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from datetime import datetime
import calendar
import os
import sys
import json
import warnings

warnings.filterwarnings("ignore")

# PPTX presentation dependencies (optional — Excel report still works without them)
try:
    # pyrefly: ignore [missing-import]
    from pptx import Presentation
    from pptx.util import Inches, Pt, Emu
    from pptx.dml.color import RGBColor
    from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
    from pptx.enum.chart import XL_CHART_TYPE, XL_LEGEND_POSITION, XL_LABEL_POSITION
    from pptx.chart.data import CategoryChartData
    from pptx.enum.shapes import MSO_SHAPE
    HAS_PPTX = True
    try:
        from PIL import Image
        Image.MAX_IMAGE_PIXELS = None
    except Exception:
        pass
except ImportError:
    HAS_PPTX = False

try:
    import matplotlib
    matplotlib.use("Agg")  # Non-interactive backend
    import matplotlib.pyplot as plt
    import matplotlib.colors as mcolors
    HAS_MATPLOTLIB = True
except ImportError:
    HAS_MATPLOTLIB = False

# ============================================================
# SECTION 1: CONFIGURATION — EDIT THIS EACH MONTH
# ============================================================
# Purpose: Holds user-configurable execution settings for the target reporting run.
# Data & Calculations:
# - report_month (1-12) & report_year: Defines target reporting window.
# - data_file: Path to master Excel file containing sales, SKU, dealer, & collections sheets.
# - output_dir & dashboard_dir: Destination folders for Excel/PPTX reports & web dashboard data.
# - region_map: Dictionary to standardise disparate region naming conventions across raw files.
# - active_threshold: Integer threshold (default 2). A distributor must make at least this many
#   purchases in a rolling 3-month window to be classified as 'Active'.
# ============================================================

CONFIG = {
    # Month you are running this report FOR (integer: 1=Jan ... 12=Dec)
    "report_month": 12,  # e.g. 4 = April (change to run for different month)
    # Year of the report month
    "report_year": 2026,
    # Full path to your master data Excel file
    "data_file": "/home/kitindi/Dropbox/WORK/UGA/RV Brewing/Analysis/master_sales_data.xlsx",
    # Folder where the output report will be saved (include trailing slash)
    "output_dir": "/home/kitindi/Dropbox/WORK/UGA/RV Brewing/Analysis/Analysis reports",
    # Region name normalisation — edit if your region names differ
    "region_map": {
        "WESTERN": "Western Kenya",
        "EASTERN": "Eastern Kenya",
        "CENTRAL": "Central",
    },
    # Distributor active threshold: min purchases in rolling 3-month window
    "active_threshold": 2,
    "dashboard_dir": "/home/kitindi/Dropbox/WORK/UGA/RV Brewing/Analysis",
}

# ============================================================
# SECTION 2: DERIVED SETTINGS & TEMPLATE GENERATOR
# ============================================================
# Purpose: Automatically derives reporting calendar variables, quarter parameters,
# baseline benchmark periods, and prior month keys. Also handles CLI template creation.
# Calculation Logic:
# - get_quarter(month): Calculates Q = floor((month - 1) / 3) + 1.
# - quarter_months(quarter): Returns array of 3 calendar months in quarter Q.
# - get_baseline(report_month, report_year): Baseline is defined as the last month of the
#   prior quarter (e.g., Dec of prior year for Q1, Mar for Q2, Jun for Q3, Sep for Q4).
# - get_prior_month / get_next_month: Handles calendar date arithmetic with year rollovers.
# - QTD_MONTHS: Array of completed months within current quarter up to report_month.
# ============================================================

# ============================================================
# TEMPLATE GENERATOR — run with: python3 monthly_report.py --create-template
# Creates a blank master_sales_data.xlsx with correct headers and sample rows
# ============================================================

if "--create-template" in sys.argv:
    print("Generating blank data template...")
    twb = Workbook()
    twb.remove(twb.active)

    # Rep_Data template
    tws1 = twb.create_sheet("Rep_Data")
    rep_headers = ["Region", "Territory", "Rep", "Year", "Month", "Target", "Actual"]
    for c, h in enumerate(rep_headers, 1):
        cell = tws1.cell(1, c, h)
        cell.font = Font(name="Arial", bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", start_color="1F3864", end_color="1F3864")
        tws1.column_dimensions[get_column_letter(c)].width = 18
    # Sample rows
    sample_reps = [
        ("Central", "Nairobi", "John Doe", 2025, 12, 5000, 4800),
        ("Central", "Nairobi", "John Doe", 2026, 1, 5500, 5200),
        ("Western Kenya", "Kisii", "Jane Smith", 2025, 12, 6000, 5800),
        ("Western Kenya", "Kisii", "Jane Smith", 2026, 1, 6500, 6100),
    ]
    for r_, row in enumerate(sample_reps, 2):
        for c_, v in enumerate(row, 1):
            tws1.cell(r_, c_, v)
    tws1.cell(
        len(sample_reps) + 3,
        1,
        "↑ Replace with your actual data. Add one row per rep per month. Month=integer (1=Jan, 12=Dec)",
    )

    # SKU_Data template
    tws2 = twb.create_sheet("SKU_Data")
    sku_headers = ["Region", "Territory", "Rep", "SKU", "Year", "Month", "Volume"]
    for c, h in enumerate(sku_headers, 1):
        cell = tws2.cell(1, c, h)
        cell.font = Font(name="Arial", bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", start_color="2E75B6", end_color="2E75B6")
        tws2.column_dimensions[get_column_letter(c)].width = 18
    sample_sku = [
        ("Central", "Nairobi", "John Doe", "SUPA #2", 2025, 12, 1200),
        ("Central", "Nairobi", "John Doe", "SPACE #2", 2025, 12, 800),
        ("Central", "Nairobi", "John Doe", "SUPA #2", 2026, 1, 1350),
        ("Central", "Nairobi", "John Doe", "SPACE #2", 2026, 1, 820),
    ]
    for r_, row in enumerate(sample_sku, 2):
        for c_, v in enumerate(row, 1):
            tws2.cell(r_, c_, v)
    tws2.cell(
        len(sample_sku) + 3,
        1,
        "↑ Replace with your actual data. One row per rep per SKU per month.",
    )

    # Dealer_Data template
    tws3 = twb.create_sheet("Dealer_Data")
    dealer_headers = [
        "Region",
        "Territory",
        "Rep",
        "Distributor",
        "Year",
        "Month",
        "Target",
        "Actual",
    ]
    for c, h in enumerate(dealer_headers, 1):
        cell = tws3.cell(1, c, h)
        cell.font = Font(name="Arial", bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", start_color="1F3864", end_color="1F3864")
        tws3.column_dimensions[get_column_letter(c)].width = 20
    sample_deal = [
        ("Central", "Nairobi", "John Doe", "ABC Distributors", 2025, 12, 1000, 950),
        ("Central", "Nairobi", "John Doe", "ABC Distributors", 2026, 1, 1100, 1050),
        ("Central", "Nairobi", "John Doe", "XYZ Traders", 2025, 12, 800, 780),
        ("Central", "Nairobi", "John Doe", "XYZ Traders", 2026, 1, 900, 860),
    ]
    for r_, row in enumerate(sample_deal, 2):
        for c_, v in enumerate(row, 1):
            tws3.cell(r_, c_, v)
    tws3.cell(
        len(sample_deal) + 3,
        1,
        "↑ Replace with your actual data. One row per distributor per month.",
    )

    # Distributor_Collections template
    tws4 = twb.create_sheet("Distributor_Collections")
    collection_headers = [
        "Region",
        "Territory",
        "Rep",
        "Distributor",
        "Year",
        "Month",
        "Sales",
        "Collections",
    ]
    for c, h in enumerate(collection_headers, 1):
        cell = tws4.cell(1, c, h)
        cell.font = Font(name="Arial", bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", start_color="70AD47", end_color="70AD47")
        tws4.column_dimensions[get_column_letter(c)].width = 20
    sample_collections = [
        ("Central", "Nairobi", "John Doe", "ABC Distributors", 2025, 12, 50000, 45000),
        ("Central", "Nairobi", "John Doe", "ABC Distributors", 2026, 1, 52000, 48500),
        ("Central", "Nairobi", "John Doe", "XYZ Traders", 2025, 12, 35000, 32000),
        ("Central", "Nairobi", "John Doe", "XYZ Traders", 2026, 1, 36000, 33500),
        (
            "Western Kenya",
            "Kisii",
            "Jane Smith",
            "Metro Supplies",
            2025,
            12,
            60000,
            55000,
        ),
        (
            "Western Kenya",
            "Kisii",
            "Jane Smith",
            "Metro Supplies",
            2026,
            1,
            62000,
            57500,
        ),
    ]
    for r_, row in enumerate(sample_collections, 2):
        for c_, v in enumerate(row, 1):
            tws4.cell(r_, c_, v)
    tws4.cell(
        len(sample_collections) + 3,
        1,
        "↑ Replace with your actual data. One row per distributor per rep per month. Sales=Deliveries, Collections=Payments received.",
    )

    # Weekly_Sales template
    tws5 = twb.create_sheet("Weekly_Sales")
    weekly_headers = ["Region", "Territory", "Rep", "Year", "Month", "Week", "Sales"]
    for c, h in enumerate(weekly_headers, 1):
        cell = tws5.cell(1, c, h)
        cell.font = Font(name="Arial", bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", start_color="C55A11", end_color="C55A11")
        tws5.column_dimensions[get_column_letter(c)].width = 18
    sample_weekly = [
        ("Central", "Nairobi", "John Doe", 2026, 7, 1, 1200),
        ("Central", "Nairobi", "John Doe", 2026, 7, 2, 1300),
        ("Western Kenya", "Kisii", "Jane Smith", 2026, 7, 1, 1500),
        ("Western Kenya", "Kisii", "Jane Smith", 2026, 7, 2, 1600),
    ]
    for r_, row in enumerate(sample_weekly, 2):
        for c_, v in enumerate(row, 1):
            tws5.cell(r_, c_, v)
    tws5.cell(
        len(sample_weekly) + 3,
        1,
        "↑ Optional weekly tracking. Week=integer (1, 2, 3, 4). Sales=weekly sales amount.",
    )

    template_path = os.path.join(os.path.dirname(CONFIG["data_file"]), "master_sales_data_TEMPLATE.xlsx")
    twb.save(template_path)
    print(f"  ✅  Blank template created: {template_path}")
    print(
        "      Fill in your data following the format in each sheet then save as master_sales_data.xlsx and run the script normally."
    )
    sys.exit(0)

# ── Month / Quarter helpers ────────────────────────────────
MONTH_NAMES = {
    1: "January",
    2: "February",
    3: "March",
    4: "April",
    5: "May",
    6: "June",
    7: "July",
    8: "August",
    9: "September",
    10: "October",
    11: "November",
    12: "December",
}
MONTH_SHORT = {k: v[:3] for k, v in MONTH_NAMES.items()}


def normalize_lookup_key(value):
    return " ".join(str(value).strip().split()).lower()


def get_quarter(month):
    return (month - 1) // 3 + 1


def quarter_months(quarter):
    """Return the 3 months in a given quarter."""
    start = (quarter - 1) * 3 + 1
    return [start, start + 1, start + 2]


def get_baseline(report_month, report_year):
    """Return (month, year) of the baseline month (last month of prior quarter)."""
    q = get_quarter(report_month)
    if q == 1:
        return 12, report_year - 1  # December of prior year
    else:
        base_month = (q - 1) * 3  # Last month of prior quarter
        return base_month, report_year


def get_prior_month(month, year):
    """Return (month, year) of the prior calendar month."""
    if month == 1:
        return 12, year - 1
    return month - 1, year


def get_next_month(month, year):
    """Return (month, year) of the next calendar month."""
    if month == 12:
        return 1, year + 1
    return month + 1, year


# ── Derived values ─────────────────────────────────────────
RM = CONFIG["report_month"]
RY = CONFIG["report_year"]
RQ = get_quarter(RM)
Q_MONTHS = quarter_months(RQ)  # all 3 months in current quarter
QTD_MONTHS = [m for m in Q_MONTHS if m <= RM]  # months completed so far this quarter
BASELINE_M, BASELINE_Y = get_baseline(RM, RY)
PRIOR_M, PRIOR_Y = get_prior_month(RM, RY)

REPORT_LABEL = f"{MONTH_NAMES[RM]} {RY}"
QUARTER_LABEL = f"Q{RQ} {RY}"
BASELINE_LABEL = f"{MONTH_NAMES[BASELINE_M]} {BASELINE_Y} (Baseline)"
PRIOR_LABEL = f"{MONTH_NAMES[PRIOR_M]} {PRIOR_Y}"
IS_QUARTER_END = RM == Q_MONTHS[-1]  # True if this is the 3rd month
IS_QUARTER_START = RM == Q_MONTHS[0]  # True if this is the 1st month
IS_HALF_YEAR = RM == 6  # True at Half Year close (June / H1)
IS_FULL_YEAR = RM == 12  # True at Full Year close (December / FY)
IS_ANNUAL_REVIEW = IS_HALF_YEAR or IS_FULL_YEAR
ANNUAL_LABEL = "H1 (Half Year)" if IS_HALF_YEAR else ("Full Year (FY)" if IS_FULL_YEAR else "")
ANNUAL_SHORT = f"H1 {RY}" if IS_HALF_YEAR else (f"FY {RY}" if IS_FULL_YEAR else "")
QTD_LABEL = f"Q{RQ} {RY} to Date ({', '.join(MONTH_SHORT[m] for m in QTD_MONTHS)})"

print(f"""
╔══════════════════════════════════════════════════╗
║  MONTHLY REPORT RUNNER
║  Report Month:   {REPORT_LABEL}
║  Quarter:        {QUARTER_LABEL}  {"[QUARTER END — Full QvQ included]" if IS_QUARTER_END else f"[Month {len(QTD_MONTHS)} of 3 — QTD analysis]"}
║  Baseline:       {BASELINE_LABEL}
║  Prior Month:    {PRIOR_LABEL}
║  QTD Months:     {QTD_LABEL}
╚══════════════════════════════════════════════════╝
""")

# ============================================================
# SECTION 3: STYLE HELPERS & EXCEL FORMATTING UTILITIES
# ============================================================
# Purpose: Provides openpyxl styling constants and helper functions to build uniformly
# formatted, publication-grade Excel workbooks.
# Design & Formatting Mechanics:
# - Hex Palette: Corporate Navy (1F3864), Blue (2E75B6), Light Blue (BDD7EE), Soft Zebra (F2F2F2),
#   KPI Alert Greens/Reds/Golds for achievement & variance highlighting.
# - Cell Helpers:
#   * fnt(color, bold, sz): Returns an openpyxl Font object.
#   * fill(c): Returns an openpyxl solid PatternFill object.
#   * _cell(): Low-level cell writer configuring value, font, fill, alignment, border, & number format.
#   * hdr / hdr2 / hdr3 / sect: Primary, secondary, tertiary header and section row builders.
#   * dat / datl / datn: Data cell formatters (right-aligned numbers, left-aligned text, & conditional color coding).
#   * tot: Total summary row formatter with double bottom borders.
#   * widths(ws, d): Applies column width dictionary {col_letter: width_in_pt}.
#   * freeze(ws, cell): Applies pane freezing to keep table header rows visible while scrolling.
# ============================================================

C_NAVY = "1F3864"
C_BLUE = "2E75B6"
C_LBLUE = "BDD7EE"
C_ALT = "F2F2F2"
C_WHITE = "FFFFFF"
C_GREEN = "C6EFCE"
C_RED = "FFC7CE"
C_GOLD = "FFEB9C"
C_ORANGE = "FCE4D6"
C_TEAL = "D9EAD3"
C_PURP = "EAD1DC"
C_DKGRN = "375623"
C_DKRED = "9C0006"


def fill(c):
    return PatternFill("solid", start_color=c, end_color=c)


def fnt(color="000000", bold=False, sz=10):
    return Font(name="Arial", bold=bold, color=color, size=sz)


thin = Side(style="thin", color="CCCCCC")
BORD = Border(left=thin, right=thin, top=thin, bottom=thin)


def _cell(
    ws, r, c, val, bg=C_WHITE, fn=None, al="center", bold=False, nf=None, color=None
):
    cell = ws.cell(row=r, column=c, value=val)
    cell.fill = fill(bg)
    cell.font = fn if fn else fnt(color or "000000", bold)
    cell.alignment = Alignment(horizontal=al, vertical="center", wrap_text=False)
    cell.border = BORD
    if nf:
        cell.number_format = nf
    elif isinstance(val, (int, float)) and not (
        isinstance(val, float) and np.isnan(val)
    ):
        cell.number_format = "#,##0"
    return cell


def hdr(ws, r, c, v):
    return _cell(ws, r, c, v, bg=C_NAVY, fn=fnt("FFFFFF", True))


def hdr2(ws, r, c, v):
    return _cell(ws, r, c, v, bg=C_BLUE, fn=fnt("FFFFFF", True))


def hdr3(ws, r, c, v):
    return _cell(ws, r, c, v, bg=C_LBLUE, fn=fnt(C_NAVY, True))


def sect(ws, r, c, v, n=1):
    cell = _cell(ws, r, c, v, bg=C_LBLUE, fn=fnt(C_NAVY, True), al="left")
    if n > 1:
        ws.merge_cells(start_row=r, start_column=c, end_row=r, end_column=c + n - 1)
    return cell


def dat(ws, r, c, v, alt=False, bold=False, bg=None, color=None, nf=None, al="right"):
    bg = bg or (C_ALT if alt else C_WHITE)
    return _cell(ws, r, c, v, bg=bg, bold=bold, al=al, nf=nf, color=color)


def datl(ws, r, c, v, alt=False, bold=False, bg=None, color=None):
    bg = bg or (C_ALT if alt else C_WHITE)
    return _cell(ws, r, c, v, bg=bg, bold=bold, al="left", color=color)


def datn(ws, r, c, v, alt=False, color_code=False, bold=False, bg=None):
    """Percentage cell with optional colour coding."""
    if v is None or (isinstance(v, float) and np.isnan(v)):
        return dat(ws, r, c, "N/A", alt=alt)
    if color_code:
        dbg = bg or (
            C_GREEN if v > 0 else (C_RED if v < 0 else (C_ALT if alt else C_WHITE))
        )
        col = C_DKGRN if v > 0 else (C_DKRED if v < 0 else "000000")
    else:
        dbg = bg or (C_ALT if alt else C_WHITE)
        col = "000000"
    return _cell(ws, r, c, v, bg=dbg, fn=fnt(col, bold), al="right", nf="0.0%")


def tot(ws, r, c, v, left=False, nf=None):
    al = "left" if left else "right"
    fn = fnt("FFFFFF", True)
    if nf is None:
        nf = "#,##0" if isinstance(v, (int, float)) and not (isinstance(v, float) and np.isnan(v)) else None
    return _cell(
        ws,
        r,
        c,
        v,
        bg=C_NAVY,
        fn=fn,
        al=al,
        nf=nf,
    )



def widths(ws, d):
    for k, v in d.items():
        ws.column_dimensions[k].width = v


def freeze(ws, cell="A3"):
    ws.freeze_panes = cell


# ============================================================
# SECTION 4: DATA LOADING & CLEANING
# ============================================================
# Purpose: Reads input Excel sheets (Rep_Data, SKU_Data, Dealer_Data, Distributor_Collections,
# and optional Weekly_Sales), sanitizes string fields, coerces numeric fields, and normalises
# territory and region naming structures across historical records.
# Data Standardisation & Ingestion Rules:
# - Sheet Verification: Ensures data_file exists; exits with helpful template instructions if missing.
# - Clean Text Columns: Trims whitespace from column names, Reps, Distributors, & SKUs.
# - String Case Normalisation: Title Case for Reps/Distributors/Territories, UPPERCASE for Regions.
# - Region Normalisation (norm): Applies mapping from CONFIG["region_map"] to harmonize varied spelling
#   (e.g., mapping 'WESTERN' -> 'Western Kenya').
# - Numeric Cleaning: Uses pd.to_numeric with errors='coerce' to safely parse Target, Actual, Volume,
#   Sales, and Collections values, replacing empty/NaN entries with 0.
# - Weekly Sales Pivot: Handles optional weekly breakdown sheets/columns, pivoting into W1..W4 structure.
# ============================================================

print("Loading data...")

if not os.path.exists(CONFIG["data_file"]):
    print(f"\n❌  DATA FILE NOT FOUND: {CONFIG['data_file']}")
    print("    Please create your master data file.")
    print("    Run:  python3 monthly_report.py --create-template")
    print("    to generate a blank template.\n")
    sys.exit(1)

xl = pd.read_excel(CONFIG["data_file"], sheet_name=None)


# ── Rep Data ───────────────────────────────────────────────
def load_rep_data(xl):
    df = xl["Rep_Data"].copy()
    df.columns = [c.strip() for c in df.columns]
    # Drop blank/header rows where Rep is missing or non-string
    df = df[df["Rep"].apply(lambda x: isinstance(x, str) and x.strip() != "")].copy()
    for col in ["Target", "Actual"]:
        df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0)
    df["Year"] = pd.to_numeric(df["Year"], errors="coerce").fillna(0).astype(int)
    df["Month"] = pd.to_numeric(df["Month"], errors="coerce").fillna(0).astype(int)
    df["Rep"] = df["Rep"].astype(str).str.strip().str.title()
    df["Territory"] = df["Territory"].astype(str).str.strip()
    df["Region"] = df["Region"].fillna("").astype(str).str.strip().str.upper()

    def norm(r):
        if not isinstance(r, str) or r.strip() in ("", "NAN"):
            return "Unknown"
        for key, val in CONFIG["region_map"].items():
            if key in r:
                return val
        return r.title()

    df["Region"] = df["Region"].apply(norm)
    return df


# ── SKU Data ───────────────────────────────────────────────
def load_sku_data(xl):
    df = xl["SKU_Data"].copy()
    df.columns = [c.strip() for c in df.columns]
    df["Volume"] = pd.to_numeric(df["Volume"], errors="coerce").fillna(0)
    df["Year"] = pd.to_numeric(df["Year"], errors="coerce").fillna(0).astype(int)
    df["Month"] = pd.to_numeric(df["Month"], errors="coerce").fillna(0).astype(int)
    df["SKU"] = df["SKU"].astype(str).str.strip()
    df["Rep"] = df["Rep"].astype(str).str.strip().str.title()
    df["Territory"] = (
        df["Territory"]
        .astype(str)
        .str.strip()
        .str.replace(r"\s+", " ", regex=True)
        .str.title()
    )
    df["Region"] = df["Region"].fillna("").astype(str).str.strip().str.upper()

    def norm(r):
        if not isinstance(r, str) or r.strip() in ("", "NAN"):
            return "Unknown"
        for key, val in CONFIG["region_map"].items():
            if key in r:
                return val
        return r.title()

    df["Region"] = df["Region"].apply(norm)
    return df


# ── Dealer Data ────────────────────────────────────────────
def load_dealer_data(xl):
    df = xl["Dealer_Data"].copy()
    df.columns = [c.strip() for c in df.columns]
    for col in ["Target", "Actual"]:
        df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0)
    df["Year"] = pd.to_numeric(df["Year"], errors="coerce").fillna(0).astype(int)
    df["Month"] = pd.to_numeric(df["Month"], errors="coerce").fillna(0).astype(int)
    df["Distributor"] = df["Distributor"].astype(str).str.strip().str.title()
    df["Rep"] = df["Rep"].astype(str).str.strip().str.title()
    df["Territory"] = df["Territory"].astype(str).str.strip()
    # Drop blank rows where Distributor is missing
    df = df[df["Distributor"].apply(lambda x: isinstance(x, str) and x.strip() != "")].copy()
    df["Region"] = df["Region"].fillna("").astype(str).str.strip().str.upper()

    def norm(r):
        if not isinstance(r, str) or r.strip() in ("", "NAN"):
            return "Unknown"
        for key, val in CONFIG["region_map"].items():
            if key in r:
                return val
        return r.title()

    df["Region"] = df["Region"].apply(norm)
    return df


rep_raw = load_rep_data(xl)
sku_raw = load_sku_data(xl)
dealer_raw = load_dealer_data(xl)


# ── Distributor Collections Data ──────────────────────────
def load_collections_data(xl):
    df = xl["Distributor_Collections"].copy()
    df.columns = [c.strip() for c in df.columns]
    for col in ["Sales", "Collections"]:
        df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0)
    df["Year"] = pd.to_numeric(df["Year"], errors="coerce").fillna(0).astype(int)
    df["Month"] = pd.to_numeric(df["Month"], errors="coerce").fillna(0).astype(int)
    df["Distributor"] = df["Distributor"].astype(str).str.strip().str.title()
    df["Rep"] = df["Rep"].astype(str).str.strip().str.title()
    df["Territory"] = df["Territory"].astype(str).str.strip()
    # Drop blank rows where Distributor is missing
    df = df[df["Distributor"].apply(lambda x: isinstance(x, str) and x.strip() != "")].copy()
    df["Region"] = df["Region"].fillna("").astype(str).str.strip().str.upper()

    def norm(r):
        if not isinstance(r, str) or r.strip() in ("", "NAN"):
            return "Unknown"
        for key, val in CONFIG["region_map"].items():
            if key in r:
                return val
        return r.title()

    df["Region"] = df["Region"].apply(norm)
    return df


collections_raw = (
    load_collections_data(xl) if "Distributor_Collections" in xl else pd.DataFrame()
)


# ── Weekly Sales Data (Optional for current month tracking) ─
def load_weekly_sales(xl):
    """
    Loads weekly sales breakdown for current month tracking.
    Supports either a 'Weekly_Sales' sheet or optional 'Week_1'..'Week_4' columns in 'Rep_Data'.
    Returns DataFrame: Rep | Year | Month | Week_1 | Week_2 | Week_3 | Week_4
    """
    if "Weekly_Sales" in xl:
        wdf = xl["Weekly_Sales"].copy()
        wdf.columns = [c.strip() for c in wdf.columns]
        wdf["Rep"] = wdf["Rep"].astype(str).str.strip().str.title()
        wdf["Year"] = pd.to_numeric(wdf["Year"], errors="coerce").fillna(0).astype(int)
        wdf["Month"] = pd.to_numeric(wdf["Month"], errors="coerce").fillna(0).astype(int)
        if "Week" in wdf.columns:
            wdf["Week"] = pd.to_numeric(wdf["Week"], errors="coerce").fillna(0).astype(int)
            sales_col = "Sales" if "Sales" in wdf.columns else ("Sales_Amount" if "Sales_Amount" in wdf.columns else "Actual")
            wdf["Sales_Val"] = pd.to_numeric(wdf[sales_col], errors="coerce").fillna(0) if sales_col in wdf.columns else 0.0
            piv = wdf.pivot_table(index=["Rep", "Year", "Month"], columns="Week", values="Sales_Val", aggfunc="sum").reset_index()
            for w in [1, 2, 3, 4]:
                if w not in piv.columns:
                    piv[w] = 0.0
            piv = piv.rename(columns={1: "Week_1", 2: "Week_2", 3: "Week_3", 4: "Week_4"})
            return piv[["Rep", "Year", "Month", "Week_1", "Week_2", "Week_3", "Week_4"]]
        else:
            for w in [1, 2, 3, 4]:
                wcol = f"Week_{w}" if f"Week_{w}" in wdf.columns else (f"W{w}" if f"W{w}" in wdf.columns else None)
                if wcol:
                    wdf[f"Week_{w}"] = pd.to_numeric(wdf[wcol], errors="coerce").fillna(0)
                else:
                    wdf[f"Week_{w}"] = 0.0
            return wdf[["Rep", "Year", "Month", "Week_1", "Week_2", "Week_3", "Week_4"]]
    elif "Rep_Data" in xl:
        rdf = xl["Rep_Data"].copy()
        rdf.columns = [c.strip() for c in rdf.columns]
        has_weeks = any(c in rdf.columns for c in ["Week_1", "Week_2", "Week_3", "Week_4", "W1", "W2", "W3", "W4"])
        if has_weeks:
            rdf["Rep"] = rdf["Rep"].astype(str).str.strip().str.title()
            rdf["Year"] = pd.to_numeric(rdf["Year"], errors="coerce").fillna(0).astype(int)
            rdf["Month"] = pd.to_numeric(rdf["Month"], errors="coerce").fillna(0).astype(int)
            for w in [1, 2, 3, 4]:
                wcol = f"Week_{w}" if f"Week_{w}" in rdf.columns else (f"W{w}" if f"W{w}" in rdf.columns else None)
                if wcol:
                    rdf[f"Week_{w}"] = pd.to_numeric(rdf[wcol], errors="coerce").fillna(0)
                else:
                    rdf[f"Week_{w}"] = 0.0
            return rdf[["Rep", "Year", "Month", "Week_1", "Week_2", "Week_3", "Week_4"]]
    return pd.DataFrame()


weekly_sales_raw = load_weekly_sales(xl)

print(
    f"  Loaded {len(rep_raw)} rep rows, {len(sku_raw)} SKU rows, {len(dealer_raw)} dealer rows, {len(collections_raw)} collection rows, {len(weekly_sales_raw)} weekly sales rows"
)

# ============================================================
# SECTION 5: ANALYTICAL COMPUTATIONS
# ============================================================
# Purpose: Main analytical processing engine. Transforms cleaned tabular inputs into wide-format
# dataframes, aggregates quarterly metrics, evaluates performance tiers, classifies product speed,
# tracks distributor churn & onboarding status, and computes cash collection KPIs.
# Computational Methodologies & Formulas:
# 1. Wide Rep Pivoting (rep_wide):
#    - Resolves Rep territory/region using current month records first (preventing transfer freeze).
#    - Merges Target (T_m_y) and Actual (A_m_y) for baseline & completed QTD months.
# 2. QTD Aggregations:
#    - QTD_Total = Sum(Actuals for m in QTD_MONTHS).
#    - QTD_Target = Sum(Targets for m in QTD_MONTHS).
#    - Curr_Ach = Actual_curr / Target_curr. QTD_Ach = QTD_Total / QTD_Target.
# 3. Growth Metrics:
#    - MoM_Pct = (Actual_curr - Actual_prior) / Actual_prior.
#    - vs_Base = (Actual_curr - Actual_base) / Actual_base.
#    - QTD_vs_Base = (QTD_Total - (Actual_base * len(QTD_MONTHS))) / (Actual_base * len(QTD_MONTHS)).
# 4. Performance Tiers (Quantile Segmentation):
#    - HIGH: QTD_Total >= 75th percentile of active reps.
#    - LOW:  QTD_Total <= 25th percentile of active reps.
#    - MID:  All intermediate performers.
# 5. SKU Speed Classification:
#    - Global QTD SKU volumes split by quantiles: FAST (>= 67th percentile), SLOW (<= 33rd percentile), MID (between).
# 6. Distributor Rolling 3-Month Status Matrix (get_status):
#    - Evaluates purchase counts in current rolling 3-month window (W_curr_n) and previous 3-month window (W_prev_n).
#    - Threshold check: Active requires W_curr_n >= active_threshold (default 2).
#    - Status Definitions:
#      * Retained:   W_curr_n >= 2 AND W_prev_n >= 1 (Stable continuous buyer).
#      * Onboarded:  W_curr_n >= 1 AND never purchased in historical data prior to current window.
#      * Reactivated: W_curr_n >= 1 AND W_prev_n = 0 AND has historical purchases before previous window.
#      * Inactive:   W_curr_n = 1 AND W_prev_n >= 2 (Declining activity).
#      * Churned:    W_curr_n = 0 AND W_prev_n < 2 (Lapsed buyer).
# 7. Distributor Collections & Receivables:
#    - Collection_Rate = Collections / Sales (Cash conversion ratio).
#    - Aged_Receivables = Sales - Collections (Uncollected balances).
# ============================================================


# ── Helper: pivot rep data to wide for a given month list ──
def rep_wide(months_years):
    """
    months_years: list of (month, year) tuples to pivot.
    Returns a wide DataFrame: one row per rep, one column pair per month.

    FIX: Region and Territory are resolved from the CURRENT report month
    first, with fallback to the most recent available month for that rep.
    The old code used drop_duplicates('Rep') with no sort, which always
    kept the first (oldest) row — freezing a rep in their original
    territory even after a transfer.
    """
    # Step 1: most-recent row per rep across all history (safe fallback)
    reps_most_recent = (
        rep_raw.sort_values(["Year", "Month"], ascending=[False, False])
        .drop_duplicates("Rep", keep="first")[["Rep", "Region", "Territory"]]
        .copy()
    )

    # Step 2: current report month's assignment (authoritative if it exists)
    reps_current_month = (
        rep_raw[(rep_raw["Year"] == RY) & (rep_raw["Month"] == RM)]
        .sort_values(["Year", "Month"], ascending=[False, False])
        .drop_duplicates("Rep", keep="first")[["Rep", "Region", "Territory"]]
        .rename(columns={"Region": "Region_cm", "Territory": "Territory_cm"})
    )

    # Step 3: merge and prefer current-month values where they exist
    reps_meta = reps_most_recent.merge(reps_current_month, on="Rep", how="left")
    reps_meta["Region"] = reps_meta["Region_cm"].where(
        reps_meta["Region_cm"].notna(), reps_meta["Region"]
    )
    reps_meta["Territory"] = reps_meta["Territory_cm"].where(
        reps_meta["Territory_cm"].notna(), reps_meta["Territory"]
    )
    reps_meta = reps_meta[["Rep", "Region", "Territory"]]

    result = reps_meta.copy()
    for m, y in months_years:
        subset = rep_raw[(rep_raw["Month"] == m) & (rep_raw["Year"] == y)][
            ["Rep", "Target", "Actual"]
        ].copy()
        subset = subset.rename(columns={"Target": f"T_{m}_{y}", "Actual": f"A_{m}_{y}"})
        result = result.merge(subset, on="Rep", how="left")
        result[f"T_{m}_{y}"] = result[f"T_{m}_{y}"].fillna(0)
        result[f"A_{m}_{y}"] = result[f"A_{m}_{y}"].fillna(0)
    return result


# ── Helper: get single-month rep actuals ──────────────────
def rep_month(month, year):
    return rep_raw[(rep_raw["Month"] == month) & (rep_raw["Year"] == year)][
        ["Rep", "Region", "Territory", "Target", "Actual"]
    ].copy()


# ── Helper: get single-month dealer actuals ───────────────
def dealer_month(month, year):
    return dealer_raw[(dealer_raw["Month"] == month) & (dealer_raw["Year"] == year)][
        ["Rep", "Region", "Territory", "Distributor", "Target", "Actual"]
    ].copy()


# ── Helper: MoM pct change ────────────────────────────────
def pct_change(new, old):
    if old and old > 0:
        return (new - old) / old
    return np.nan


# ── Helper: safe nanmean ──────────────────────────────────
def safe_mean(lst):
    vals = [v for v in lst if v is not None and not np.isnan(v)]
    return np.mean(vals) if vals else np.nan


# ──────────────────────────────────────────────────────────
# BUILD KEY DATA STRUCTURES
# ──────────────────────────────────────────────────────────

# Months to include: baseline + all QTD months
# We include the baseline for comparison reference
all_months_yr = [(BASELINE_M, BASELINE_Y)] + [(m, RY) for m in QTD_MONTHS]
col_keys = [(m, y) for m, y in all_months_yr]

# Wide rep dataframe
rep_wide_df = rep_wide(all_months_yr)

BASE_KEY = f"A_{BASELINE_M}_{BASELINE_Y}"  # e.g. A_12_2025
CURRENT_KEY = f"A_{RM}_{RY}"
PRIOR_KEY = f"A_{PRIOR_M}_{PRIOR_Y}"
BASE_T_KEY = f"T_{BASELINE_M}_{BASELINE_Y}"
CURR_T_KEY = f"T_{RM}_{RY}"

# QTD total per rep
qtd_cols = [f"A_{m}_{RY}" for m in QTD_MONTHS if f"A_{m}_{RY}" in rep_wide_df.columns]
rep_wide_df["QTD_Total"] = rep_wide_df[qtd_cols].sum(axis=1)
rep_wide_df["QTD_Target"] = rep_wide_df[
    [f"T_{m}_{RY}" for m in QTD_MONTHS if f"T_{m}_{RY}" in rep_wide_df.columns]
].sum(axis=1)

# Current month achievement %
rep_wide_df["Curr_Ach"] = np.where(
    rep_wide_df[CURR_T_KEY] > 0,
    rep_wide_df[CURRENT_KEY] / rep_wide_df[CURR_T_KEY],
    np.nan,
)

# QTD achievement %
rep_wide_df["QTD_Ach"] = np.where(
    rep_wide_df["QTD_Target"] > 0,
    rep_wide_df["QTD_Total"] / rep_wide_df["QTD_Target"],
    np.nan,
)

# MoM growth (current vs prior)
rep_wide_df["MoM_Pct"] = rep_wide_df.apply(
    lambda row: pct_change(row.get(CURRENT_KEY, 0), row.get(PRIOR_KEY, 0)), axis=1
)

# Growth vs baseline
rep_wide_df["vs_Base"] = rep_wide_df.apply(
    lambda row: pct_change(row.get(CURRENT_KEY, 0), row.get(BASE_KEY, 0)), axis=1
)

# QTD vs baseline
rep_wide_df["QTD_vs_Base"] = rep_wide_df.apply(
    lambda row: pct_change(
        row.get("QTD_Total", 0),
        row.get(BASE_KEY, 0) * len(QTD_MONTHS) if row.get(BASE_KEY, 0) > 0 else 0,
    ),
    axis=1,
)

# Performance tier (based on current QTD)
active_temp = rep_wide_df[rep_wide_df["QTD_Total"] > 0]
if len(active_temp) > 0:
    q75 = active_temp["QTD_Total"].quantile(0.75)
    q25 = active_temp["QTD_Total"].quantile(0.25)

    def tier(v):
        if v >= q75:
            return "HIGH"
        if v <= q25:
            return "LOW"
        return "MID"

    rep_wide_df["Tier"] = rep_wide_df["QTD_Total"].apply(tier)
else:
    rep_wide_df["Tier"] = "MID"

active_reps = rep_wide_df[rep_wide_df["QTD_Total"] > 0].copy()

# ── SKU analysis ───────────────────────────────────────────
# QTD SKU volumes
sku_qtd = (
    sku_raw[(sku_raw["Year"] == RY) & (sku_raw["Month"].isin(QTD_MONTHS))]
    .groupby(["SKU", "Region", "Territory", "Rep"])["Volume"]
    .sum()
    .reset_index()
)
sku_qtd.rename(columns={"Volume": "QTD_Vol"}, inplace=True)

# Current month SKU
sku_curr = sku_raw[(sku_raw["Year"] == RY) & (sku_raw["Month"] == RM)][
    ["SKU", "Region", "Territory", "Rep", "Volume"]
].copy()
sku_curr.rename(columns={"Volume": "Curr_Vol"}, inplace=True)

# Prior month SKU
sku_prior = sku_raw[(sku_raw["Year"] == PRIOR_Y) & (sku_raw["Month"] == PRIOR_M)][
    ["SKU", "Region", "Territory", "Rep", "Volume"]
].copy()
sku_prior.rename(columns={"Volume": "Prior_Vol"}, inplace=True)

# Baseline SKU
sku_base = sku_raw[(sku_raw["Year"] == BASELINE_Y) & (sku_raw["Month"] == BASELINE_M)][
    ["SKU", "Region", "Territory", "Rep", "Volume"]
].copy()
sku_base.rename(columns={"Volume": "Base_Vol"}, inplace=True)

# All months per SKU for MoM trend
sku_trend_rows = []
for m, y in all_months_yr:
    sub = sku_raw[(sku_raw["Year"] == y) & (sku_raw["Month"] == m)]
    agg = sub.groupby("SKU")["Volume"].sum().reset_index()
    agg["Month"] = m
    agg["Year"] = y
    sku_trend_rows.append(agg)
sku_trend_global = (
    pd.concat(sku_trend_rows, ignore_index=True) if sku_trend_rows else pd.DataFrame()
)

# Global SKU QTD aggregation
sku_global_qtd = (
    sku_qtd.groupby("SKU")["QTD_Vol"].sum().sort_values(ascending=False).reset_index()
)
total_qtd_vol = sku_global_qtd["QTD_Vol"].sum()
sku_global_qtd["Pct"] = (
    sku_global_qtd["QTD_Vol"] / total_qtd_vol if total_qtd_vol > 0 else 0
)

# SKU speed classification based on QTD
if len(sku_global_qtd) > 0:
    q67 = sku_global_qtd["QTD_Vol"].quantile(0.67)
    q33 = sku_global_qtd["QTD_Vol"].quantile(0.33)

    def sku_speed(v):
        if v >= q67:
            return "FAST"
        if v <= q33:
            return "SLOW"
        return "MID"

    sku_global_qtd["Speed"] = sku_global_qtd["QTD_Vol"].apply(sku_speed)
else:
    sku_global_qtd["Speed"] = "MID"

# ── Dealer analysis ────────────────────────────────────────
# We need 3 rolling months for churn/onboarding analysis.
# Rolling window: [month_before_Q_start, month1_in_Q, month2_in_Q]
# W_prev = [Baseline, QM1, QM2] or whatever 3 months precede current
# W_curr = [QM1, QM2, QM3] or last 3 available months


# Build purchase flags per dealer per month
def dealer_flags(dealer_df, month_year_list):
    """
    Returns dealer-level df with purchase flags for each (month, year).

    FIX: Rep, Region and Territory are resolved from the CURRENT report
    month first, falling back to the most recent available month.
    The old code used drop_duplicates('Distributor') with no sort, which
    always kept the oldest row — freezing a distributor's rep/territory
    assignment even after a transfer.
    """
    # Step 1: most-recent row per distributor across all history
    most_recent = (
        dealer_df.sort_values(["Year", "Month"], ascending=[False, False])
        .drop_duplicates("Distributor", keep="first")[
            ["Rep", "Region", "Territory", "Distributor"]
        ]
        .copy()
    )

    # Step 2: current report month's assignment (authoritative if present)
    curr_month_meta = (
        dealer_df[(dealer_df["Year"] == RY) & (dealer_df["Month"] == RM)]
        .sort_values(["Year", "Month"], ascending=[False, False])
        .drop_duplicates("Distributor", keep="first")[
            ["Distributor", "Rep", "Region", "Territory"]
        ]
        .rename(
            columns={
                "Rep": "Rep_cm",
                "Region": "Region_cm",
                "Territory": "Territory_cm",
            }
        )
    )

    # Step 3: merge and prefer current-month values where they exist
    all_dealers = most_recent.merge(curr_month_meta, on="Distributor", how="left")
    for col in ["Rep", "Region", "Territory"]:
        all_dealers[col] = all_dealers[f"{col}_cm"].where(
            all_dealers[f"{col}_cm"].notna(), all_dealers[col]
        )
    all_dealers = all_dealers[["Rep", "Region", "Territory", "Distributor"]]

    result = all_dealers.copy()
    for m, y in month_year_list:
        sub = dealer_df[(dealer_df["Month"] == m) & (dealer_df["Year"] == y)][
            ["Distributor", "Actual"]
        ].copy()
        sub[f"P_{m}_{y}"] = (sub["Actual"] > 0).astype(int)
        sub = sub[["Distributor", f"P_{m}_{y}"]].drop_duplicates("Distributor")
        result = result.merge(sub, on="Distributor", how="left")
        result[f"P_{m}_{y}"] = result[f"P_{m}_{y}"].fillna(0).astype(int)
    return result


# Rolling window: need 3 consecutive months ending at current month
# W_curr = last 3 months (or whatever is available)
rolling_3 = []
m_, y_ = RM, RY
for _ in range(3):
    rolling_3.insert(0, (m_, y_))
    m_, y_ = get_prior_month(m_, y_)

# W_prev = 3 months before current month (shifted back one)
rolling_3_prev = []
m_, y_ = PRIOR_M, PRIOR_Y
for _ in range(3):
    rolling_3_prev.insert(0, (m_, y_))
    m_, y_ = get_prior_month(m_, y_)

dealer_flags_curr = dealer_flags(dealer_raw, rolling_3)
dealer_flags_prev = dealer_flags(dealer_raw, rolling_3_prev)

# W_curr active: ≥ threshold purchases in rolling_3
curr_flag_cols = [f"P_{m}_{y}" for m, y in rolling_3]
prev_flag_cols = [f"P_{m}_{y}" for m, y in rolling_3_prev]

dealer_flags_curr["W_curr_n"] = dealer_flags_curr[curr_flag_cols].sum(axis=1)
dealer_flags_curr["W_curr"] = (
    dealer_flags_curr["W_curr_n"] >= CONFIG["active_threshold"]
)

dealer_flags_prev["W_prev_n"] = dealer_flags_prev[prev_flag_cols].sum(axis=1)
dealer_flags_prev["W_prev"] = (
    dealer_flags_prev["W_prev_n"] >= CONFIG["active_threshold"]
)

dealer_combined = dealer_flags_curr.merge(
    dealer_flags_prev[["Distributor", "W_prev", "W_prev_n"]],
    on="Distributor",
    how="left",
)
dealer_combined["W_prev"] = dealer_combined["W_prev"].fillna(False)
dealer_combined["W_prev_n"] = dealer_combined["W_prev_n"].fillna(0)

# ── New Status Logic: Identify all-time and pre-prev window activity ──
# This enables proper classification of Reactivated vs Onboarded distributors

# 1. ever_purchased: has ANY purchase PRIOR to current window (rolling_3)
in_curr_window = pd.Series(False, index=dealer_raw.index)
for m, y in rolling_3:
    in_curr_window |= (dealer_raw["Month"] == m) & (dealer_raw["Year"] == y)
before_curr_raw = dealer_raw[~in_curr_window]

ever_purchased = (
    before_curr_raw.groupby("Distributor")["Actual"]
    .apply(lambda x: (x > 0).any())
    .reset_index()
)
ever_purchased.columns = ["Distributor", "ever_purchased"]

# 2. before_prev_active: had ANY purchase before rolling_3_prev window
# Find the earliest month in rolling_3_prev
earliest_prev_month_data = [m for m, y in rolling_3_prev]
earliest_prev_month = min(earliest_prev_month_data)
earliest_prev_year = rolling_3_prev[0][1]  # year of first entry in rolling_3_prev

before_prev_cutoff = dealer_raw[
    (dealer_raw["Year"] < earliest_prev_year)
    | (
        (dealer_raw["Year"] == earliest_prev_year)
        & (dealer_raw["Month"] < earliest_prev_month)
    )
]
before_prev_active = (
    before_prev_cutoff.groupby("Distributor")["Actual"]
    .apply(lambda x: (x > 0).any() if len(x) > 0 else False)
    .reset_index()
)
before_prev_active.columns = ["Distributor", "before_prev_active"]

# Merge into dealer_combined
dealer_combined = dealer_combined.merge(ever_purchased, on="Distributor", how="left")
dealer_combined = dealer_combined.merge(
    before_prev_active, on="Distributor", how="left"
)
dealer_combined["ever_purchased"] = dealer_combined["ever_purchased"].fillna(False)
dealer_combined["before_prev_active"] = dealer_combined["before_prev_active"].fillna(
    False
)


def get_status(row):
    """
    Status classification based on purchase counts:
    - Retained: 2+ purchases in current window + 1+ in prev (shows continuity, stable customers)
    - Onboarded: Never purchased before + now active in current window (brand new)
    - Reactivated: Had historical activity, 0 purchases in prev, now active (1+) in current
    - Inactive: Was active (2+) in prev but declining to 1 purchase in current
    - Churned: 0 purchases in both windows and was inactive in prev
    """
    curr_count = row["W_curr_n"]
    prev_count = row["W_prev_n"]

    # Retained: 2+ in current AND at least 1 in previous (continuity + stability)
    if curr_count >= 2 and prev_count >= 1:
        return "Retained"

    # Onboarded: never purchased before, now active
    if curr_count >= 1 and not row["ever_purchased"]:
        return "Onboarded"

    # Reactivated: had history, no activity in prev, now active
    if curr_count >= 1 and prev_count == 0 and row["before_prev_active"]:
        return "Reactivated"

    # Inactive: was active before (2+) but declining to 1 purchase
    if curr_count == 1 and prev_count >= 2:
        return "Inactive"

    # Churned: no purchases in current and inactive in previous
    if curr_count == 0 and prev_count < 2:
        return "Churned"

    # Catch-all inactive
    return "Inactive"


dealer_combined["Status"] = dealer_combined.apply(get_status, axis=1)

# Add QTD volumes to dealers
dealer_qtd_vol = (
    dealer_raw[(dealer_raw["Year"] == RY) & (dealer_raw["Month"].isin(QTD_MONTHS))]
    .groupby("Distributor")["Actual"]
    .sum()
    .reset_index()
    .rename(columns={"Actual": "QTD_Vol"})
)
dealer_curr_vol = (
    dealer_raw[(dealer_raw["Year"] == RY) & (dealer_raw["Month"] == RM)]
    .groupby("Distributor")["Actual"]
    .sum()
    .reset_index()
    .rename(columns={"Actual": "Curr_Vol"})
)

dealer_combined = dealer_combined.merge(dealer_qtd_vol, on="Distributor", how="left")
dealer_combined = dealer_combined.merge(dealer_curr_vol, on="Distributor", how="left")
dealer_combined["QTD_Vol"] = dealer_combined["QTD_Vol"].fillna(0)
dealer_combined["Curr_Vol"] = dealer_combined["Curr_Vol"].fillna(0)

# Also attach baseline and each month vol
for m, y in all_months_yr:
    sub = dealer_raw[(dealer_raw["Year"] == y) & (dealer_raw["Month"] == m)][
        ["Distributor", "Actual"]
    ].rename(columns={"Actual": f"Vol_{m}_{y}"})
    dealer_combined = dealer_combined.merge(sub, on="Distributor", how="left")
    dealer_combined[f"Vol_{m}_{y}"] = dealer_combined[f"Vol_{m}_{y}"].fillna(0)

REGIONS = active_reps["Region"].unique().tolist() if len(active_reps) > 0 else []

print(
    f"  Active reps: {len(active_reps)} | QTD volume: {int(rep_wide_df['QTD_Total'].sum()):,}"
)
print(
    f"  Distributors: {len(dealer_combined)} | Retained: {(dealer_combined['Status'] == 'Retained').sum()} | Onboarded: {(dealer_combined['Status'] == 'Onboarded').sum()} | Reactivated: {(dealer_combined['Status'] == 'Reactivated').sum()} | Churned: {(dealer_combined['Status'] == 'Churned').sum()}"
)

# ── Collections Analysis (Sales vs Collections) ────────────
# Build month-on-month and QTD aggregations by Rep and Distributor
if len(collections_raw) > 0:
    # Monthly aggregation by Rep (for rep-level performance)
    collections_by_rep_month = (
        collections_raw.groupby(["Region", "Territory", "Rep", "Year", "Month"])[
            ["Sales", "Collections"]
        ]
        .sum()
        .reset_index()
    )

    # Monthly aggregation by Distributor (for distributor-level performance)
    collections_by_dist_month = (
        collections_raw.groupby(
            ["Region", "Territory", "Rep", "Distributor", "Year", "Month"]
        )[["Sales", "Collections"]]
        .sum()
        .reset_index()
    )

    # Calculate collection rate % (Collections / Sales)
    collections_by_rep_month["Collection_Rate"] = (
        collections_by_rep_month["Collections"] / collections_by_rep_month["Sales"]
    ).where(collections_by_rep_month["Sales"] > 0, np.nan)
    collections_by_dist_month["Collection_Rate"] = (
        collections_by_dist_month["Collections"] / collections_by_dist_month["Sales"]
    ).where(collections_by_dist_month["Sales"] > 0, np.nan)

    # QTD aggregations (same quarter months as sales reports)
    collections_qtd_rep = (
        collections_by_rep_month[
            (collections_by_rep_month["Year"] == RY)
            & (collections_by_rep_month["Month"].isin(QTD_MONTHS))
        ]
        .groupby(["Region", "Territory", "Rep"])[["Sales", "Collections"]]
        .sum()
        .reset_index()
    )
    collections_qtd_rep["Collection_Rate"] = (
        collections_qtd_rep["Collections"] / collections_qtd_rep["Sales"]
    ).where(collections_qtd_rep["Sales"] > 0, np.nan)

    collections_qtd_dist = (
        collections_by_dist_month[
            (collections_by_dist_month["Year"] == RY)
            & (collections_by_dist_month["Month"].isin(QTD_MONTHS))
        ]
        .groupby(["Region", "Territory", "Rep", "Distributor"])[
            ["Sales", "Collections"]
        ]
        .sum()
        .reset_index()
    )
    collections_qtd_dist["Collection_Rate"] = (
        collections_qtd_dist["Collections"] / collections_qtd_dist["Sales"]
    ).where(collections_qtd_dist["Sales"] > 0, np.nan)

    print(
        f"  Collections data: {len(collections_raw)} transaction rows loaded for MoM & Quarterly analysis"
    )

# ============================================================
# SECTION 6: WORKBOOK BUILDING & INSIGHT HELPER FUNCTIONS
# ============================================================
# Purpose: Defines analytical risk/opportunity calculation functions and constructs all openpyxl
# worksheets in the output workbook (Executive Summary, Monthly Performance, Quarterly Pacing,
# Regional Analysis, SKU Breakdown, Dealer Health, Collections Overview, Action Plans, etc.).
# Specialized Analytical Calculations:
# 1. calc_distributor_concentration():
#    - Concentration Risk = (Sum(Vol of Top 5 Distributors) / Total Volume) * 100.
#    - Herfindahl-Hirschman Index (HHI) = Sum((Vol_i / Total_Vol)^2).
#    - Risk Rating: HIGH (Top 5 > 65%), MODERATE (Top 5 > 50%), LOW (<= 50%).
# 2. calc_territory_penetration():
#    - Penetration Rate % = (Active Distributors / Total Listed Distributors) * 100.
#    - Reactivation Opp = Count of distributors active in previous 3-month window but inactive in current.
# 3. calc_sku_concentration():
#    - Rep Top-3 SKU Share % = (Sum(Vol of Rep's top 3 SKUs) / Rep's Total Vol) * 100.
#    - Risk Rating: HIGH (> 75%), MODERATE (> 60%), DIVERSIFIED (<= 60%).
# 4. calc_rep_efficiency():
#    - Vol_Per_Active = Total Vol / Active Count.
#    - Vol_Per_Listed = Total Vol / Total Listed.
#    - Retention_Rate = (Active_curr / Active_prev) * 100.
#    - Utilization = (Active_curr / Total Listed) * 100.
# 5. calc_growth_trajectory():
#    - Evaluates MoM volume slope across QTD months: ACCELERATING (pct_2_3 > pct_1_2), DECELERATING, or STEADY.
# 6. calc_distributor_payment_reliability():
#    - Evaluates Collection Rate %, monthly rate volatility (std dev of rates), and MoM direction.
#    - Risk Rating: HIGH if rate < 70% OR volatility > 0.20; MODERATE if rate < 85%; LOW if rate >= 85%.
# 7. calc_collection_targets():
#    - Benchmark Target = min(Region Average Rate + 5%, 95%).
# 8. Sheet Generation Pipeline:
#    - Constructs styled tables, summary KPI callouts, section headers, conditional fills, total rows,
#      and column dimension auto-sizing across all generated Excel sheets.
# ============================================================


# ── Helper: Distributor Concentration Risk ──────────────────
def calc_distributor_concentration():
    """
    Calculates concentration risk (how dependent on top distributors).
    Returns: top 5 dist %, Herfindahl index, risk level
    """
    top5_df = dealer_combined.nlargest(5, "QTD_Vol")
    top5_vol = top5_df["QTD_Vol"].sum()
    total_vol = dealer_combined["QTD_Vol"].sum()
    top5_pct = (top5_vol / total_vol * 100) if total_vol > 0 else 0

    # Herfindahl index (0-1, higher = more concentration)
    herfindahl = (
        ((dealer_combined["QTD_Vol"] / total_vol) ** 2).sum() if total_vol > 0 else 0
    )

    risk = "HIGH ⚠️" if top5_pct > 65 else ("MODERATE" if top5_pct > 50 else "LOW ✓")

    return top5_pct, herfindahl, risk, top5_df


# ── Helper: Territory Penetration ──────────────────────────
def calc_territory_penetration():
    """
    Returns penetration rate and reactivation opportunities per rep.
    """
    if active_reps.empty:
        return pd.DataFrame(columns=["Rep", "Territory", "Region", "Total_Listed", "Active", "Penetration", "Reactivation_Opp"])
    results = []
    for _, rep_row in active_reps.iterrows():
        rep_name = rep_row["Rep"]
        rep_dealers = dealer_combined[dealer_combined["Rep"] == rep_name]

        total_listed = len(rep_dealers)
        active_count = int(rep_dealers["W_curr"].sum())
        penetration = (active_count / total_listed * 100) if total_listed > 0 else 0

        # Reactivation: were active in prior but not current
        reactivation = int(((rep_dealers["W_prev"]) & ~(rep_dealers["W_curr"])).sum())

        results.append(
            {
                "Rep": rep_name,
                "Territory": rep_row["Territory"],
                "Region": rep_row["Region"],
                "Total_Listed": total_listed,
                "Active": active_count,
                "Penetration": penetration,
                "Reactivation_Opp": reactivation,
            }
        )
    return pd.DataFrame(results)


# ── Helper: SKU Concentration per Rep ──────────────────────
def calc_sku_concentration():
    """
    Returns SKU concentration per rep (top 3 SKU %).
    """
    results = []
    for _, rep_row in active_reps.iterrows():
        rep_name = rep_row["Rep"]
        rep_sku = (
            sku_qtd[sku_qtd["Rep"] == rep_name]
            .groupby("SKU")["QTD_Vol"]
            .sum()
            .sort_values(ascending=False)
        )

        if len(rep_sku) > 0:
            top3_vol = rep_sku.head(3).sum()
            total_vol = rep_sku.sum()
            top3_pct = (top3_vol / total_vol * 100) if total_vol > 0 else 0
            top_sku = rep_sku.index[0] if len(rep_sku) > 0 else "N/A"
            risk = (
                "HIGH RISK ⚠️"
                if top3_pct > 75
                else ("MODERATE" if top3_pct > 60 else "DIVERSIFIED ✓")
            )
        else:
            top3_pct = 0
            top_sku = "N/A"
            risk = "N/A"

        results.append(
            {
                "Rep": rep_name,
                "Region": rep_row["Region"],
                "Top_SKU": top_sku,
                "Top3_Pct": top3_pct,
                "Risk_Level": risk,
            }
        )
    return pd.DataFrame(results)


# ── Helper: Rep Productivity & Efficiency ────────────────
def calc_rep_efficiency():
    """
    Returns vol per distributor, retention rate, utilization.
    """
    results = []
    for _, rep_row in active_reps.iterrows():
        rep_name = rep_row["Rep"]
        rep_dealers = dealer_combined[dealer_combined["Rep"] == rep_name]

        total_vol = rep_dealers["QTD_Vol"].sum()
        active_curr = int(rep_dealers["W_curr"].sum())
        active_prev = int(rep_dealers["W_prev"].sum())
        total_listed = len(rep_dealers)

        vol_per_active = (total_vol / active_curr) if active_curr > 0 else 0
        vol_per_listed = (total_vol / total_listed) if total_listed > 0 else 0
        retention_rate = (active_curr / active_prev * 100) if active_prev > 0 else 0
        utilization = (active_curr / total_listed * 100) if total_listed > 0 else 0

        results.append(
            {
                "Rep": rep_name,
                "Region": rep_row["Region"],
                "Vol_Per_Active": int(vol_per_active),
                "Vol_Per_Listed": int(vol_per_listed),
                "Retention_Rate": retention_rate,
                "Utilization": utilization,
                "Efficiency_Score": vol_per_active,  # For ranking
            }
        )
    df = pd.DataFrame(results)
    if df.empty or "Efficiency_Score" not in df.columns:
        return df
    return df.sort_values("Efficiency_Score", ascending=False)


# ── Helper: Growth Trajectory ────────────────────────────
def calc_growth_trajectory():
    """
    Returns momentum (accelerating/decelerating) for each rep.
    """
    results = []
    for _, rep_row in active_reps.iterrows():
        rep_name = rep_row["Rep"]

        # Get 3-month trend
        m1_key = f"A_{QTD_MONTHS[0]}_{RY}" if QTD_MONTHS else None
        m2_key = f"A_{QTD_MONTHS[1]}_{RY}" if len(QTD_MONTHS) > 1 else None
        m3_key = f"A_{QTD_MONTHS[2]}_{RY}" if len(QTD_MONTHS) > 2 else None

        if m1_key and m1_key in rep_row:
            m1_vol = rep_row.get(m1_key, 0)
            m2_vol = rep_row.get(m2_key, 0) if m2_key else 0
            m3_vol = rep_row.get(m3_key, 0) if m3_key else 0

            pct_1_2 = pct_change(m2_vol, m1_vol)
            pct_2_3 = pct_change(m3_vol, m2_vol)

            if not np.isnan(pct_1_2) and not np.isnan(pct_2_3):
                if pct_2_3 > pct_1_2:
                    trend = "📈 ACCELERATING"
                elif pct_2_3 < pct_1_2:
                    trend = "📉 DECELERATING"
                else:
                    trend = "→ STEADY"
            else:
                trend = "→ STEADY"
        else:
            trend = "→ STEADY"

        results.append(
            {
                "Rep": rep_name,
                "Region": rep_row["Region"],
                "Trend": trend,
                "MoM_Current": rep_row.get("MoM_Pct", np.nan),
                "QTD_Growth": rep_row.get("QTD_vs_Base", np.nan),
            }
        )
    return pd.DataFrame(results)


# ── Helper: Inactive Distributors (Reactivation Targets) ──
def calc_inactive_opportunities():
    """
    Returns distributors that were active in prior window but not current.
    Ranked by historical importance.
    """
    inactive = dealer_combined[
        (dealer_combined["W_prev"]) & ~(dealer_combined["W_curr"])
    ].copy()
    inactive = inactive.sort_values("QTD_Vol", ascending=False).head(20)

    return inactive[["Distributor", "Rep", "Region", "QTD_Vol", "W_prev_n"]].copy()


# ── Helper: Distributor Health Dashboard ─────────────────
def calc_distributor_health():
    """
    Identifies at-risk, recovering, and star distributors.
    """
    health_results = []

    for _, dist_row in dealer_combined.iterrows():
        dist_name = dist_row["Distributor"]

        # Get recent months volume
        curr_vol = dist_row.get("Curr_Vol", 0)

        # Trend check: is it declining?
        qtd_vol = dist_row.get("QTD_Vol", 0)

        # Status interpretation
        status = dist_row.get("Status", "Inactive")

        if status == "Churned":
            health = "AT RISK ⚠️"
        elif status == "Onboarded":
            health = "RECOVERING 📈"
        elif status == "Retained" and curr_vol > 500:
            health = "STAR ⭐"
        elif status == "Retained":
            health = "STABLE"
        else:
            health = "INACTIVE"

        health_results.append(
            {
                "Distributor": dist_name,
                "Rep": dist_row["Rep"],
                "Health": health,
                "Status": status,
                "QTD_Vol": qtd_vol,
            }
        )

    return pd.DataFrame(health_results)


# ── Helper: Regional Performance Analysis ────────────────
def calc_regional_opportunities():
    """
    Identifies regions with growth potential, churn issues, etc.
    """
    regional = []
    for region in REGIONS:
        region_reps = active_reps[active_reps["Region"] == region]
        region_dealers = dealer_combined[dealer_combined["Region"] == region]

        if len(region_reps) == 0:
            continue

        # Growth rate
        growth = pct_change(
            region_reps[CURRENT_KEY].sum(), region_reps[PRIOR_KEY].sum()
        )

        # Churn this window
        churned = int((region_dealers["Status"] == "Churned").sum())
        onboarded = int((region_dealers["Status"] == "Onboarded").sum())

        opportunity = (
            "📈 HIGH GROWTH"
            if growth and growth > 0.10
            else ("📉 NEEDS SUPPORT" if churned > onboarded else "→ STABLE")
        )

        regional.append(
            {
                "Region": region,
                "Reps": len(region_reps),
                "Growth_Rate": growth,
                "Churned": churned,
                "Onboarded": onboarded,
                "Opportunity": opportunity,
            }
        )

    return pd.DataFrame(regional)


# ── Helper: SKU Cross-Sell Opportunities ─────────────────
def calc_sku_opportunities():
    """
    Identifies which reps are strong in which SKUs (mentors) and which need help.
    """
    sku_list = sku_global_qtd["SKU"].tolist()
    results = []

    for sku in sku_list[:5]:  # Top 5 SKUs
        sku_reps = sku_qtd[sku_qtd["SKU"] == sku].groupby("Rep")["QTD_Vol"].sum()
        if len(sku_reps) > 0:
            best_rep = sku_reps.idxmax()
            best_vol = sku_reps.max()
            results.append(
                {
                    "SKU": sku,
                    "Top_Rep": best_rep,
                    "Vol": int(best_vol),
                    "Opportunity": f"Coach others; {best_rep} is expert",
                }
            )

    return pd.DataFrame(results)


# ────────────────────────────────────────────────────────────
# COLLECTIONS ANALYSIS HELPERS
# ────────────────────────────────────────────────────────────


# ── Helper 1: Rep Collection Performance Ranking ──────────
def calc_rep_collection_performance():
    """
    Ranks reps by collection rate % (cash conversion).
    Includes aged receivables (Sales - Collections) as risk metric.
    """
    if len(collections_raw) == 0 or "collections_qtd_rep" not in globals():
        return pd.DataFrame()

    # DEBUG
    print(
        f"DEBUG calc_rep_collection_performance: active_reps has {len(active_reps)} rows"
    )
    print(f"DEBUG collections_qtd_rep has {len(collections_qtd_rep)} rows")
    print(f"DEBUG active_reps columns: {active_reps.columns.tolist()}")
    print(f"DEBUG collections_qtd_rep columns: {collections_qtd_rep.columns.tolist()}")
    print(
        f"DEBUG active_reps Rep names (first 3): {active_reps['Rep'].head(3).tolist()}"
    )
    print(
        f"DEBUG collections_qtd_rep Rep names: {collections_qtd_rep['Rep'].unique().tolist()}"
    )

    results = []
    for _, rep_row in active_reps.iterrows():
        rep_name = rep_row["Rep"]
        rep_key = normalize_lookup_key(rep_name)
        rep_data = collections_qtd_rep[
            collections_qtd_rep["Rep"].apply(normalize_lookup_key) == rep_key
        ]

        print(f"DEBUG   Rep: {rep_name}, matching rows: {len(rep_data)}")
        if len(rep_data) == 0:
            continue

        sales_qtd = rep_data["Sales"].sum()
        coll_qtd = rep_data["Collections"].sum()
        coll_rate = (coll_qtd / sales_qtd) if sales_qtd > 0 else np.nan
        aged_receivables = sales_qtd - coll_qtd

        # MoM comparison
        rep_month_mask = (
            collections_by_rep_month["Rep"].apply(normalize_lookup_key) == rep_key
        )
        curr_month_data = collections_by_rep_month[
            rep_month_mask
            & (collections_by_rep_month["Year"] == RY)
            & (collections_by_rep_month["Month"] == RM)
        ]
        curr_rate = (
            curr_month_data["Collection_Rate"].iloc[0]
            if len(curr_month_data) > 0
            else np.nan
        )

        prior_month_data = collections_by_rep_month[
            rep_month_mask
            & (collections_by_rep_month["Year"] == PRIOR_Y)
            & (collections_by_rep_month["Month"] == PRIOR_M)
        ]
        prior_rate = (
            prior_month_data["Collection_Rate"].iloc[0]
            if len(prior_month_data) > 0
            else np.nan
        )

        results.append(
            {
                "Rep": rep_name,
                "Region": rep_row["Region"],
                "Territory": rep_row["Territory"],
                "QTD_Sales": sales_qtd,
                "QTD_Collections": coll_qtd,
                "QTD_Rate": coll_rate,
                "Current_Rate": curr_rate,
                "Prior_Rate": prior_rate,
                "Rate_Trend": pct_change(curr_rate, prior_rate)
                if not np.isnan(curr_rate) and not np.isnan(prior_rate)
                else np.nan,
                "Aged_Receivables": aged_receivables,
                "AR_Pct_Sales": (aged_receivables / sales_qtd) if sales_qtd > 0 else 0,
            }
        )
    df = pd.DataFrame(results)
    if len(df) == 0:
        return df
    return df.sort_values("QTD_Rate", ascending=False, na_position="last")


# ── Helper 2: Bottom Collection Performers ──────────────
def calc_bottom_collection_reps():
    """
    Identifies bottom 5 reps with low collection rates (cash conversion).
    Highlights priority for credit review.
    """
    perf_df = calc_rep_collection_performance()
    if len(perf_df) == 0:
        return pd.DataFrame()
    return perf_df.tail(5).sort_values("QTD_Rate", ascending=True)


# ── Helper 3: Distributor Payment Reliability Profile ───
def calc_distributor_payment_reliability():
    """
    Profiles distributors by payment reliability:
    - Collection rate (% of sales collected)
    - Payment consistency (std dev of collection rate)
    - Trend (improving/declining)
    - Risk level (based on rate & trend)
    """
    if len(collections_raw) == 0 or "collections_qtd_dist" not in globals():
        return pd.DataFrame()

    results = []
    for _, dist_row in dealer_combined.iterrows():
        dist_name = dist_row["Distributor"]
        dist_data = collections_qtd_dist[
            collections_qtd_dist["Distributor"] == dist_name
        ]

        if len(dist_data) == 0:
            continue

        sales_qtd = dist_data["Sales"].sum()
        coll_qtd = dist_data["Collections"].sum()
        coll_rate = (coll_qtd / sales_qtd) if sales_qtd > 0 else np.nan
        aged_receivables = sales_qtd - coll_qtd

        # Get monthly data for trend
        dist_monthly = collections_by_dist_month[
            (collections_by_dist_month["Distributor"] == dist_name)
            & (collections_by_dist_month["Year"] == RY)
            & (collections_by_dist_month["Month"].isin(QTD_MONTHS))
        ]
        monthly_rates = dist_monthly["Collection_Rate"].dropna().tolist()
        rate_volatility = np.std(monthly_rates) if len(monthly_rates) > 1 else 0

        # Trend: is it improving or declining?
        if len(monthly_rates) >= 2:
            trend = pct_change(monthly_rates[-1], monthly_rates[0])
        else:
            trend = np.nan

        # Risk classification
        if coll_rate < 0.7:
            risk = "HIGH ⚠️"
        elif coll_rate < 0.85:
            risk = "MODERATE"
        else:
            risk = "LOW ✓"

        # Add volatility penalty
        if rate_volatility > 0.2:
            risk = "HIGH ⚠️"  # Inconsistent payer is risky

        results.append(
            {
                "Distributor": dist_name,
                "Rep": dist_row["Rep"],
                "Region": dist_row["Region"],
                "Status": dist_row["Status"],
                "QTD_Sales": sales_qtd,
                "QTD_Collections": coll_qtd,
                "Collection_Rate": coll_rate,
                "Aged_Receivables": aged_receivables,
                "Rate_Volatility": rate_volatility,
                "Trend": trend,
                "Risk_Level": risk,
            }
        )

    df = pd.DataFrame(results)
    if len(df) == 0:
        return df
    return df.sort_values("Collection_Rate", ascending=True)


def calc_collection_targets():
    """
    Suggests collection % targets for each rep based on:
    - Region peer average
    - Rep's own historical performance
    - Distributor quality in territory
    """
    if len(collections_raw) == 0 or "collections_qtd_rep" not in globals():
        return pd.DataFrame()

    perf_df = calc_rep_collection_performance()
    results = []

    for _, row in perf_df.iterrows():
        rep_name = row["Rep"]
        region = row["Region"]

        # Region average (baseline target)
        region_reps = perf_df[perf_df["Region"] == region]
        region_avg = region_reps["QTD_Rate"].mean()

        # Rep's current performance
        current_rate = row["QTD_Rate"]

        # Suggested target: region average + 5% buffer
        # Unless already above region avg, then maintain current
        if current_rate >= region_avg:
            suggested_target = current_rate
            incentive = "MAINTAIN"
        else:
            suggested_target = min(region_avg, 0.95)  # Cap at 95%
            incentive = "IMPROVE"

        # Distributor quality check
        rep_dists = dealer_combined[dealer_combined["Rep"] == rep_name]
        high_risk_dists = len(rep_dists[rep_dists["Status"] == "Churned"])
        risk_factor = (
            "HIGH FRICTION" if high_risk_dists > len(rep_dists) * 0.3 else "NORMAL"
        )

        results.append(
            {
                "Rep": rep_name,
                "Region": region,
                "Territory": row["Territory"],
                "Current_Rate": current_rate,
                "Region_Avg": region_avg,
                "Suggested_Target": suggested_target,
                "Incentive": incentive,
                "Gap_to_Target": suggested_target - current_rate if current_rate else 0,
                "Risk_Factor": risk_factor,
            }
        )

    df = pd.DataFrame(results)
    if len(df) == 0:
        return df
    return df.sort_values("Gap_to_Target", ascending=False)


def calc_collection_trend_analysis():
    """
    Analyzes MoM collection trends: are collections keeping pace with sales?
    Flags divergence (sales up, collections down = warning sign).
    """
    if len(collections_raw) == 0 or "collections_by_rep_month" not in globals():
        return pd.DataFrame()

    results = []

    for _, rep_row in active_reps.iterrows():
        rep_name = rep_row["Rep"]

        # Get current and prior month data
        curr_data = collections_by_rep_month[
            (collections_by_rep_month["Rep"] == rep_name)
            & (collections_by_rep_month["Year"] == RY)
            & (collections_by_rep_month["Month"] == RM)
        ]

        prior_data = collections_by_rep_month[
            (collections_by_rep_month["Rep"] == rep_name)
            & (collections_by_rep_month["Year"] == PRIOR_Y)
            & (collections_by_rep_month["Month"] == PRIOR_M)
        ]

        if len(curr_data) == 0:
            continue

        curr_sales = curr_data["Sales"].iloc[0]
        curr_coll = curr_data["Collections"].iloc[0]
        curr_rate = curr_data["Collection_Rate"].iloc[0]

        if len(prior_data) > 0:
            prior_sales = prior_data["Sales"].iloc[0]
            prior_coll = prior_data["Collections"].iloc[0]
            prior_rate = prior_data["Collection_Rate"].iloc[0]
        else:
            prior_sales = prior_coll = prior_rate = 0

        sales_growth = pct_change(curr_sales, prior_sales)
        coll_growth = pct_change(curr_coll, prior_coll)

        # Divergence analysis: are growth rates moving apart?
        divergence = (
            coll_growth - sales_growth
            if not np.isnan(sales_growth) and not np.isnan(coll_growth)
            else np.nan
        )

        # Warning: sales growing but collections stalling/declining
        if (
            not np.isnan(sales_growth)
            and sales_growth > 0
            and (np.isnan(coll_growth) or coll_growth <= 0)
        ):
            alert = "⚠️ SALES UP, COLLECTIONS FLAT"
        elif not np.isnan(divergence) and divergence < -0.10:
            alert = "⚠️ COLLECTIONS LAGGING SALES"
        elif not np.isnan(divergence) and divergence > 0.10:
            alert = "✓ COLLECTIONS OUTPACING SALES"
        else:
            alert = "→ ALIGNED"

        results.append(
            {
                "Rep": rep_name,
                "Region": rep_row["Region"],
                "Territory": rep_row["Territory"],
                "Sales_Growth": sales_growth,
                "Collections_Growth": coll_growth,
                "Divergence": divergence,
                "Current_Rate": curr_rate,
                "Prior_Rate": prior_rate,
                "Alert": alert,
            }
        )

    return pd.DataFrame(results)


wb = Workbook()
wb.remove(wb.active)


# Convenience: month column header label
def mlabel(m, y):
    if (m, y) == (BASELINE_M, BASELINE_Y):
        return f"{MONTH_SHORT[m]} {y} (Base)"
    if m == RM and y == RY:
        return f"{MONTH_SHORT[m]} {y} ◀ Current"
    return f"{MONTH_SHORT[m]} {y}"


# ────────────────────────────────────────────────────────────
# SHEET: COVER PAGE
# ────────────────────────────────────────────────────────────
ws0 = wb.create_sheet("0. Report Summary")
ws0.sheet_view.showGridLines = False
ws0.sheet_properties.tabColor = C_NAVY

for col, w in zip("ABCDEFGH", [4, 40, 14, 14, 14, 14, 14, 14]):
    ws0.column_dimensions[col].width = w

r = 1
ws0.row_dimensions[r].height = 10
r += 1

# Title
ws0.merge_cells(f"B{r}:H{r}")
c = ws0.cell(r, 2, "ALCOHOL SALES — PERFORMANCE REPORT")
c.font = fnt("FFFFFF", True, 18)
c.fill = fill(C_NAVY)
c.alignment = Alignment(horizontal="center", vertical="center")
ws0.row_dimensions[r].height = 36
r += 1

ws0.merge_cells(f"B{r}:H{r}")
c = ws0.cell(r, 2, f"{REPORT_LABEL}  |  {QUARTER_LABEL}")
c.font = fnt("FFFFFF", True, 13)
c.fill = fill(C_BLUE)
c.alignment = Alignment(horizontal="center", vertical="center")
ws0.row_dimensions[r].height = 24
r += 2

# Run parameters table
params = [
    ("Report Month", REPORT_LABEL),
    ("Quarter", QUARTER_LABEL),
    ("QTD Months Covered", QTD_LABEL),
    ("Baseline Month", BASELINE_LABEL),
    ("Prior Month", PRIOR_LABEL),
    (
        "Quarter Complete?",
        "YES — Full QvQ analysis included"
        if IS_QUARTER_END
        else f"NO — {len(QTD_MONTHS)} of 3 months ({', '.join(MONTH_SHORT[m] for m in QTD_MONTHS)})",
    ),
    ("Generated On", datetime.now().strftime("%d %B %Y, %H:%M")),
    ("Data File", CONFIG["data_file"]),
]
for i, (k, v) in enumerate(params):
    alt = i % 2 == 1
    ws0.cell(r, 2, k).font = fnt(C_NAVY, True)
    ws0.cell(r, 2).fill = fill(C_LBLUE if not alt else C_ALT)
    ws0.cell(r, 2).border = BORD
    ws0.merge_cells(f"C{r}:H{r}")
    ws0.cell(r, 3, v).font = fnt("000000", False)
    ws0.cell(r, 3).fill = fill(C_ALT if not alt else C_WHITE)
    ws0.cell(r, 3).border = BORD
    ws0.row_dimensions[r].height = 18
    r += 1

r += 1
# Key metrics summary
ws0.merge_cells(f"B{r}:H{r}")
c = ws0.cell(r, 2, "KEY METRICS SNAPSHOT")
c.font = fnt("FFFFFF", True, 11)
c.fill = fill(C_BLUE)
c.alignment = Alignment(horizontal="center", vertical="center")
ws0.row_dimensions[r].height = 22
r += 1

metrics = [
    ("Global QTD Volume (bottles)", int(rep_wide_df["QTD_Total"].sum())),
    (
        f"{REPORT_LABEL} Volume",
        int(rep_wide_df[CURRENT_KEY].sum()) if CURRENT_KEY in rep_wide_df else 0,
    ),
    (
        f"MoM Growth ({PRIOR_LABEL} → {REPORT_LABEL})",
        f"{pct_change(rep_wide_df[CURRENT_KEY].sum() if CURRENT_KEY in rep_wide_df else 0, rep_wide_df[PRIOR_KEY].sum() if PRIOR_KEY in rep_wide_df else 0):.1%}"
        if PRIOR_KEY in rep_wide_df
        else "N/A",
    ),
    ("Active Reps (QTD volume > 0)", len(active_reps)),
    ("Total Distributors", len(dealer_combined)),
    ("Active Distributors (W_curr)", int(dealer_combined["W_curr"].sum())),
    ("Onboarded this window", int((dealer_combined["Status"] == "Onboarded").sum())),
    ("Churned this window", int((dealer_combined["Status"] == "Churned").sum())),
    (
        "Net Distributor Change",
        int((dealer_combined["Status"] == "Onboarded").sum())
        - int((dealer_combined["Status"] == "Churned").sum()),
    ),
    ("SKUs Active (QTD > 0)", int((sku_global_qtd["QTD_Vol"] > 0).sum())),
]

# Collections metrics
if len(collections_raw) > 0 and "collections_qtd_rep" in globals():
    total_qtd_sales = float(collections_qtd_rep["Sales"].sum())
    total_qtd_coll = float(collections_qtd_rep["Collections"].sum())
    qtd_coll_rate = (total_qtd_coll / total_qtd_sales) if total_qtd_sales > 0 else 0

    curr_coll_data = collections_by_rep_month[
        (collections_by_rep_month["Year"] == RY)
        & (collections_by_rep_month["Month"] == RM)
    ]
    total_curr_sales = float(curr_coll_data["Sales"].sum())
    total_curr_coll = float(curr_coll_data["Collections"].sum())
    curr_coll_rate = (total_curr_coll / total_curr_sales) if total_curr_sales > 0 else 0

    prior_coll_data = collections_by_rep_month[
        (collections_by_rep_month["Year"] == PRIOR_Y)
        & (collections_by_rep_month["Month"] == PRIOR_M)
    ]
    total_prior_sales = float(prior_coll_data["Sales"].sum())
    total_prior_coll = float(prior_coll_data["Collections"].sum())
    prior_coll_rate = (total_prior_coll / total_prior_sales) if total_prior_sales > 0 else 0

    mom_coll_rate_chg = (curr_coll_rate - prior_coll_rate) if total_prior_sales > 0 else np.nan

    metrics.extend([
        ("Global QTD Collections (KSh)", int(total_qtd_coll)),
        (f"{REPORT_LABEL} Collections (KSh)", int(total_curr_coll)),
        ("Global QTD Collection Rate", f"{qtd_coll_rate:.1%}"),
        (f"{REPORT_LABEL} Collection Rate", f"{curr_coll_rate:.1%}"),
        (
            f"MoM Collection Rate Change ({PRIOR_LABEL} → {REPORT_LABEL})",
            f"{mom_coll_rate_chg:+.1%}" if not np.isnan(mom_coll_rate_chg) else "N/A",
        ),
    ])
for i, (k, v) in enumerate(metrics):
    alt = i % 2 == 1
    ws0.cell(r, 2, k).font = fnt(C_NAVY, True)
    ws0.cell(r, 2).fill = fill(C_LBLUE if not alt else C_ALT)
    ws0.cell(r, 2).border = BORD
    ws0.merge_cells(f"C{r}:H{r}")
    cell = ws0.cell(r, 3, v)
    cell.font = fnt("000000", True, 11)
    cell.fill = fill(C_ALT if not alt else C_WHITE)
    cell.border = BORD
    cell.number_format = "#,##0" if isinstance(v, int) else "@"
    ws0.row_dimensions[r].height = 18
    r += 1

# Sheets index
r += 1
ws0.merge_cells(f"B{r}:H{r}")
c = ws0.cell(r, 2, "SHEET INDEX")
c.font = fnt("FFFFFF", True, 11)
c.fill = fill(C_NAVY)
c.alignment = Alignment(horizontal="center", vertical="center")
ws0.row_dimensions[r].height = 22
r += 1

sheet_idx = [
    ("0. Report Summary", "This page — run parameters, key metrics, sheet index"),
    (
        "1. Monthly Snapshot",
        f"Current month ({REPORT_LABEL}) performance vs prior month",
    ),
    ("2. MoM Trends", "Month-on-month trend for all available months"),
    ("3. QTD Analysis", f"{QTD_LABEL} — running quarter totals vs targets"),
    ("4. Rep Rankings", "Sales rep rankings — current month + QTD"),
    ("5. SKU Analysis", "SKU volumes — current month, QTD, MoM trends"),
    ("6. Regional Performance", "Region and territory breakdown"),
    ("7. Distributor Rankings", "Top distributors — current month and QTD"),
    ("8. Onboarding & Churn", "Distributor active/churn/onboarding — rolling window"),
    ("9. Active Distributors", "Active distributor count with net add/loss"),
    ("10. Coverage Analysis", "Territory coverage expansion or decline"),
    ("11. Sales Force Analysis", "High/low performers, gaps, anomalies"),
    ("12. SKU Insights", "Fast/slow movers, concentration, regional preferences"),
    ("13. Growth Diagnostics", "Where growth and decline are coming from"),
]
if IS_QUARTER_END:
    sheet_idx.append(
        ("14. Quarter Close", f"Full {QUARTER_LABEL} vs prior quarter comparison")
    )
    sheet_idx.append(
        (
            "15. Quarterly Appraisal",
            f"Sales KPI evaluation & distributor onboarding metrics for {QUARTER_LABEL}",
        )
    )

# Add Collections sheets if data available
if len(collections_raw) > 0:
    sheet_idx.append(
        (
            "16. MoM Sales vs Collections",
            f"Month-on-month sales & collections performance by rep ({REPORT_LABEL} vs {PRIOR_LABEL})",
        )
    )
    sheet_idx.append(
        (
            "17. MoM Collections by Distributor",
            "Sales vs collections by distributor — current vs prior month",
        )
    )
    sheet_idx.append(
        (
            "18. Quarterly Sales vs Collections",
            f"Quarter-to-date sales & collections performance by rep ({QTD_LABEL})",
        )
    )
    sheet_idx.append(
        (
            "19. Quarterly Collections by Distributor",
            f"QTD sales vs collections by distributor ({QTD_LABEL})",
        )
    )

for i, (name, desc) in enumerate(sheet_idx):
    alt = i % 2 == 1
    ws0.cell(r, 2, name).font = fnt(C_NAVY, True, 9)
    ws0.cell(r, 2).fill = fill(C_LBLUE if not alt else C_ALT)
    ws0.cell(r, 2).border = BORD
    ws0.merge_cells(f"C{r}:H{r}")
    ws0.cell(r, 3, desc).font = fnt("000000", False, 9)
    ws0.cell(r, 3).fill = fill(C_ALT if not alt else C_WHITE)
    ws0.cell(r, 3).border = BORD
    ws0.row_dimensions[r].height = 15
    r += 1

# ────────────────────────────────────────────────────────────
# SHEET 1: MONTHLY SNAPSHOT (current month vs prior)
# ────────────────────────────────────────────────────────────
ws1 = wb.create_sheet("1. Monthly Snapshot")
freeze(ws1, "A3")
r = 1

sect(ws1, r, 1, f"MONTHLY SNAPSHOT — {REPORT_LABEL}  |  vs  {PRIOR_LABEL}", 14)
r += 1
for c, h in enumerate(
    [
        "Rank",
        "Sales Rep",
        "Region",
        "Territory",
        "Tier",
        PRIOR_LABEL,
        REPORT_LABEL,
        "MoM Change",
        "MoM %",
        "Target",
        "Achievement %",
        "vs Baseline",
    ],
    1,
):
    hdr(ws1, r, c, h)
r += 1

curr_df = (
    rep_wide_df[rep_wide_df[CURRENT_KEY] > 0]
    .sort_values(CURRENT_KEY, ascending=False)
    .reset_index(drop=True)
)
for i, row in curr_df.iterrows():
    alt = i % 2 == 1
    tier_bg = {"HIGH": C_GREEN, "MID": C_GOLD, "LOW": C_ORANGE}.get(
        row.get("Tier", "MID"), C_WHITE
    )
    dat(ws1, r, 1, i + 1, alt=alt, al="center")
    datl(ws1, r, 2, row["Rep"], alt=alt, bold=True)
    datl(ws1, r, 3, row["Region"], alt=alt)
    datl(ws1, r, 4, row["Territory"], alt=alt)
    datl(ws1, r, 5, row.get("Tier", ""), bg=tier_bg)
    dat(ws1, r, 6, int(row.get(PRIOR_KEY, 0)), alt=alt)
    dat(ws1, r, 7, int(row[CURRENT_KEY]), alt=alt, bold=True)
    mom_chg = int(row[CURRENT_KEY] - row.get(PRIOR_KEY, 0))
    mom_bg = C_GREEN if mom_chg > 0 else (C_RED if mom_chg < 0 else None)
    dat(
        ws1,
        r,
        8,
        mom_chg,
        alt=alt,
        bg=mom_bg,
        color=C_DKGRN if mom_chg > 0 else (C_DKRED if mom_chg < 0 else None),
    )
    datn(ws1, r, 9, row.get("MoM_Pct"), alt=alt, color_code=True, bold=True)
    dat(ws1, r, 10, int(row.get(CURR_T_KEY, 0)), alt=alt)
    datn(ws1, r, 11, row.get("Curr_Ach"), alt=alt, color_code=False)
    datn(ws1, r, 12, row.get("vs_Base"), alt=alt, color_code=True)
    r += 1

# Totals
g_prior = int(curr_df[PRIOR_KEY].sum()) if PRIOR_KEY in curr_df else 0
g_curr = int(curr_df[CURRENT_KEY].sum())
g_mom_chg = g_curr - g_prior
g_mom_pct = pct_change(g_curr, g_prior)
g_tgt = int(curr_df[CURR_T_KEY].sum()) if CURR_T_KEY in curr_df else 0
g_ach = (g_curr / g_tgt) if g_tgt > 0 else np.nan
g_base = curr_df[BASE_KEY].sum() if BASE_KEY in curr_df else 0
g_vs_base = pct_change(g_curr, g_base)

tot(ws1, r, 1, "", left=True)
tot(ws1, r, 2, "GLOBAL TOTAL", left=True)
for c_ in [3, 4, 5]:
    tot(ws1, r, c_, "")
tot(ws1, r, 6, g_prior)
tot(ws1, r, 7, g_curr)
tot(ws1, r, 8, g_mom_chg)
tot(ws1, r, 9, g_mom_pct if pd.notna(g_mom_pct) else "—", nf="0.0%" if pd.notna(g_mom_pct) else None)
tot(ws1, r, 10, g_tgt)
tot(ws1, r, 11, g_ach if pd.notna(g_ach) else "—", nf="0.0%" if pd.notna(g_ach) else None)
tot(ws1, r, 12, g_vs_base if pd.notna(g_vs_base) else "—", nf="0.0%" if pd.notna(g_vs_base) else None)
r += 2

# Regional breakdown
for region in REGIONS:
    rdf = curr_df[curr_df["Region"] == region]
    if len(rdf) == 0:
        continue
    sect(ws1, r, 1, f"REGION: {region.upper()}", 12)
    r += 1
    for c, h in enumerate(
        [
            "Rank",
            "Sales Rep",
            "Territory",
            "Tier",
            PRIOR_LABEL,
            REPORT_LABEL,
            "MoM Change",
            "MoM %",
            "Achievement %",
        ],
        1,
    ):
        hdr2(ws1, r, c, h)
    r += 1
    for i, (_, row) in enumerate(rdf.iterrows()):
        alt = i % 2 == 1
        tier_bg = {"HIGH": C_GREEN, "MID": C_GOLD, "LOW": C_ORANGE}.get(
            row.get("Tier", ""), C_WHITE
        )
        dat(ws1, r, 1, i + 1, alt=alt, al="center")
        datl(ws1, r, 2, row["Rep"], alt=alt, bold=True)
        datl(ws1, r, 3, row["Territory"], alt=alt)
        datl(ws1, r, 4, row.get("Tier", ""), bg=tier_bg)
        dat(ws1, r, 5, int(row.get(PRIOR_KEY, 0)), alt=alt)
        dat(ws1, r, 6, int(row[CURRENT_KEY]), alt=alt, bold=True)
        mom_chg = int(row[CURRENT_KEY] - row.get(PRIOR_KEY, 0))
        dat(
            ws1,
            r,
            7,
            mom_chg,
            alt=alt,
            bg=C_GREEN if mom_chg > 0 else (C_RED if mom_chg < 0 else None),
            color=C_DKGRN if mom_chg > 0 else (C_DKRED if mom_chg < 0 else None),
        )
        datn(ws1, r, 8, row.get("MoM_Pct"), alt=alt, color_code=True)
        datn(ws1, r, 9, row.get("Curr_Ach"), alt=alt)
        r += 1
    r_prior = int(rdf[PRIOR_KEY].sum()) if PRIOR_KEY in rdf.columns else 0
    r_curr = int(rdf[CURRENT_KEY].sum())
    r_mom_chg = r_curr - r_prior
    r_mom_pct = pct_change(r_curr, r_prior)
    r_tgt = int(rdf[CURR_T_KEY].sum()) if CURR_T_KEY in rdf.columns else 0
    r_ach = (r_curr / r_tgt) if r_tgt > 0 else np.nan

    tot(ws1, r, 1, "", left=True)
    tot(ws1, r, 2, f"{region} Total", left=True)
    tot(ws1, r, 3, "")
    tot(ws1, r, 4, "")
    tot(ws1, r, 5, r_prior)
    tot(ws1, r, 6, r_curr)
    tot(ws1, r, 7, r_mom_chg)
    tot(ws1, r, 8, r_mom_pct if pd.notna(r_mom_pct) else "—", nf="0.0%" if pd.notna(r_mom_pct) else None)
    tot(ws1, r, 9, r_ach if pd.notna(r_ach) else "—", nf="0.0%" if pd.notna(r_ach) else None)
    r += 2

widths(
    ws1,
    {
        "A": 6,
        "B": 22,
        "C": 18,
        "D": 20,
        "E": 10,
        "F": 16,
        "G": 16,
        "H": 14,
        "I": 12,
        "J": 14,
        "K": 14,
        "L": 14,
    },
)

# ────────────────────────────────────────────────────────────
# SHEET 2: MoM TRENDS (all available months)
# ────────────────────────────────────────────────────────────
ws2 = wb.create_sheet("2. MoM Trends")
freeze(ws2, "A3")
r = 1

month_labels = [mlabel(m, y) for m, y in all_months_yr]
ncols = 4 + len(all_months_yr) * 2  # base cols + (actual+pct) per month

sect(
    ws2,
    r,
    1,
    f"MONTH-ON-MONTH TRENDS — All Months Available  |  Baseline: {BASELINE_LABEL}",
    ncols,
)
r += 1
headers = ["Sales Rep", "Region", "Territory", "Tier"]
for m, y in all_months_yr:
    headers.append(mlabel(m, y))
    headers.append("vs Prior %" if (m, y) != (BASELINE_M, BASELINE_Y) else "—")
for c, h in enumerate(headers, 1):
    hdr(ws2, r, c, h)
r += 1

for i, row in (
    rep_wide_df.sort_values("QTD_Total", ascending=False)
    .reset_index(drop=True)
    .iterrows()
):
    alt = i % 2 == 1
    tier_bg = {"HIGH": C_GREEN, "MID": C_GOLD, "LOW": C_ORANGE}.get(
        row.get("Tier", ""), C_WHITE
    )
    datl(ws2, r, 1, row["Rep"], alt=alt, bold=True)
    datl(ws2, r, 2, row["Region"], alt=alt)
    datl(ws2, r, 3, row["Territory"], alt=alt)
    datl(ws2, r, 4, row.get("Tier", ""), bg=tier_bg)
    col = 5
    prev_val = None
    for m, y in all_months_yr:
        ak = f"A_{m}_{y}"
        v = int(row.get(ak, 0))
        is_curr = m == RM and y == RY
        bg = C_TEAL if is_curr else None
        dat(ws2, r, col, v, alt=alt, bold=is_curr, bg=bg)
        col += 1
        if (m, y) == (BASELINE_M, BASELINE_Y):
            dat(ws2, r, col, "—", alt=alt, al="center")
        else:
            datn(ws2, r, col, pct_change(v, prev_val), alt=alt, color_code=True)
        col += 1
        prev_val = v
    r += 1

# Totals row
tot(ws2, r, 1, "GLOBAL TOTAL", left=True)
for c_ in [2, 3, 4]:
    tot(ws2, r, c_, "")
col = 5
prev_tot = None
for m, y in all_months_yr:
    ak = f"A_{m}_{y}"
    v = int(rep_wide_df[ak].sum()) if ak in rep_wide_df.columns else 0
    tot(ws2, r, col, v)
    col += 1
    if (m, y) == (BASELINE_M, BASELINE_Y):
        tot(ws2, r, col, "")
    else:
        pct_v = pct_change(v, prev_tot)
        cell = ws2.cell(row=r, column=col)
        cell.value = pct_v
        cell.fill = fill(C_NAVY)
        cell.font = fnt("FFFFFF", True)
        cell.number_format = "0.0%"
        cell.border = BORD
        cell.alignment = Alignment(horizontal="right", vertical="center")
    col += 1
    prev_tot = v
r += 2

wbase = {"A": 22, "B": 16, "C": 20, "D": 10}
for i, _ in enumerate(all_months_yr):
    wbase[get_column_letter(5 + i * 2)] = 14
    wbase[get_column_letter(6 + i * 2)] = 12
widths(ws2, wbase)

# ────────────────────────────────────────────────────────────
# CURRENT MONTH TARGETS & EXPECTED CLOSING (on ws2)
# ────────────────────────────────────────────────────────────

# Calculate current month (tracked weekly)
NEXT_M, NEXT_Y = RM, RY
NEXT_LABEL = f"{MONTH_NAMES[NEXT_M]} {NEXT_Y}"
NEXT_T_KEY = f"T_{NEXT_M}_{NEXT_Y}"

# Get current month targets from data
next_month_targets = (
    rep_month(NEXT_M, NEXT_Y) if NEXT_M in range(1, 13) else pd.DataFrame()
)

# Merge current month targets with rep_wide_df for weekly tracking structure
if len(next_month_targets) > 0:
    next_month_targets = next_month_targets[["Rep", "Target", "Actual"]].rename(
        columns={"Target": "Next_Target", "Actual": "Next_Actual"}
    )
    rep_next = rep_wide_df.merge(next_month_targets, on="Rep", how="left")
    rep_next["Next_Target"] = rep_next["Next_Target"].fillna(0)
    rep_next["Next_Actual"] = rep_next["Next_Actual"].fillna(0)
else:
    rep_next = rep_wide_df.copy()
    rep_next["Next_Target"] = 0
    rep_next["Next_Actual"] = 0

# Merge weekly sales data if available for current month
if len(weekly_sales_raw) > 0:
    curr_weekly = weekly_sales_raw[(weekly_sales_raw["Year"] == NEXT_Y) & (weekly_sales_raw["Month"] == NEXT_M)]
    if len(curr_weekly) > 0:
        rep_next = rep_next.merge(curr_weekly[["Rep", "Week_1", "Week_2", "Week_3", "Week_4"]], on="Rep", how="left")
        for col_ in ["Week_1", "Week_2", "Week_3", "Week_4"]:
            rep_next[col_] = rep_next[col_].fillna(0)

if "Week_1" not in rep_next.columns:
    for col_ in ["Week_1", "Week_2", "Week_3", "Week_4"]:
        rep_next[col_] = 0.0

r += 2  # Add spacing

# Section header
sect(
    ws2,
    r,
    1,
    f"MONTHLY TARGETS & EXPECTED CLOSING — {NEXT_LABEL}",
    12,
)
r += 1

# Headers for upcoming month targets tracking
for c, h in enumerate(
    [
        "Sales Rep",
        "Region",
        "Territory",
        "Tier",
        f"{NEXT_LABEL} Target",
        "Week 1",
        "Week 2",
        "Week 3",
        "Week 4",
        "Running Total",
        "Expected Closing",
        "% of Target",
    ],
    1,
):
    hdr(ws2, r, c, h)
r += 1

# Data rows for upcoming month targets
for i, row in (
    rep_next.sort_values("QTD_Total", ascending=False).reset_index(drop=True).iterrows()
):
    alt = i % 2 == 1
    tier_bg = {"HIGH": C_GREEN, "MID": C_GOLD, "LOW": C_ORANGE}.get(
        row.get("Tier", ""), C_WHITE
    )
    next_target_val = row.get("Next_Target", 0)
    next_actual_val = row.get("Next_Actual", 0)
    next_target = int(next_target_val) if pd.notna(next_target_val) else 0
    next_actual = int(next_actual_val) if pd.notna(next_actual_val) else 0

    w1 = int(row.get("Week_1", 0)) if pd.notna(row.get("Week_1")) else 0
    w2 = int(row.get("Week_2", 0)) if pd.notna(row.get("Week_2")) else 0
    w3 = int(row.get("Week_3", 0)) if pd.notna(row.get("Week_3")) else 0
    w4 = int(row.get("Week_4", 0)) if pd.notna(row.get("Week_4")) else 0

    weeks_list = [w1, w2, w3, w4]
    non_zero_weeks = [w for w in weeks_list if w > 0]
    n_weeks = len(non_zero_weeks)

    if n_weeks > 0:
        running_total = sum(weeks_list)
    else:
        running_total = next_actual

    days_in_month = calendar.monthrange(NEXT_Y, NEXT_M)[1]
    if n_weeks > 0 and n_weeks < 4:
        days_elapsed = n_weeks * 7
        daily_avg = running_total / days_elapsed
        expected_closing = int(round(daily_avg * days_in_month))
    elif n_weeks == 4:
        expected_closing = running_total
    else:
        if next_actual > 0:
            days_elapsed = 7
            daily_avg = next_actual / days_elapsed
            expected_closing = int(round(daily_avg * days_in_month))
        else:
            expected_closing = 0

    pct_target = (expected_closing / next_target) if next_target > 0 else np.nan

    # Rep info columns
    datl(ws2, r, 1, row["Rep"], alt=alt, bold=True)
    datl(ws2, r, 2, row["Region"], alt=alt)
    datl(ws2, r, 3, row["Territory"], alt=alt)
    datl(ws2, r, 4, row.get("Tier", ""), bg=tier_bg)

    # Monthly target
    dat(ws2, r, 5, next_target, alt=alt, bold=True)

    # Weekly columns (6-9)
    if n_weeks > 0:
        dat(ws2, r, 6, w1 if w1 > 0 else "", alt=alt, al="center")
        dat(ws2, r, 7, w2 if w2 > 0 else "", alt=alt, al="center")
        dat(ws2, r, 8, w3 if w3 > 0 else "", alt=alt, al="center")
        dat(ws2, r, 9, w4 if w4 > 0 else "", alt=alt, al="center")
    else:
        dat(ws2, r, 6, next_actual if next_actual > 0 else "", alt=alt, al="center")
        dat(ws2, r, 7, "", alt=alt, al="center")
        dat(ws2, r, 8, "", alt=alt, al="center")
        dat(ws2, r, 9, "", alt=alt, al="center")

    # Running total (10)
    dat(ws2, r, 10, running_total if running_total > 0 else "", alt=alt, bold=True)

    # Expected closing (11)
    dat(ws2, r, 11, expected_closing if expected_closing > 0 else "", alt=alt)

    # % of Target (12)
    if pd.notna(pct_target) and expected_closing > 0:
        datn(ws2, r, 12, pct_target, alt=alt, color_code=True)
    else:
        dat(ws2, r, 12, "—", alt=alt, al="center")

    r += 1

# Totals row for upcoming month targets
g_target_sub = int(rep_next["Next_Target"].sum())
g_w1 = int(rep_next["Week_1"].sum()) if "Week_1" in rep_next and rep_next["Week_1"].sum() > 0 else (int(rep_next["Next_Actual"].sum()) if rep_next["Next_Actual"].sum() > 0 else 0)
g_w2 = int(rep_next["Week_2"].sum()) if "Week_2" in rep_next and rep_next["Week_2"].sum() > 0 else 0
g_w3 = int(rep_next["Week_3"].sum()) if "Week_3" in rep_next and rep_next["Week_3"].sum() > 0 else 0
g_w4 = int(rep_next["Week_4"].sum()) if "Week_4" in rep_next and rep_next["Week_4"].sum() > 0 else 0

sub_weeks = [g_w1, g_w2, g_w3, g_w4]
sub_filled = [w for w in sub_weeks if w > 0]
n_g_weeks = len(sub_filled)
g_running = sum(sub_weeks) if sum(sub_weeks) > 0 else int(rep_next["Next_Actual"].sum())

days_in_month = calendar.monthrange(NEXT_Y, NEXT_M)[1]
if n_g_weeks > 0 and n_g_weeks < 4:
    g_days_elapsed = n_g_weeks * 7
    g_daily_avg = g_running / g_days_elapsed
    g_expected = int(round(g_daily_avg * days_in_month))
elif n_g_weeks == 4:
    g_expected = g_running
else:
    if g_running > 0:
        g_days_elapsed = 7
        g_daily_avg = g_running / g_days_elapsed
        g_expected = int(round(g_daily_avg * days_in_month))
    else:
        g_expected = 0

g_pct_sub = (g_expected / g_target_sub) if g_target_sub > 0 else np.nan

tot(ws2, r, 1, "MONTHLY TOTAL", left=True)
for c_ in [2, 3, 4]:
    tot(ws2, r, c_, "")
tot(ws2, r, 5, g_target_sub)
tot(ws2, r, 6, g_w1 if g_w1 > 0 else "")
tot(ws2, r, 7, g_w2 if g_w2 > 0 else "")
tot(ws2, r, 8, g_w3 if g_w3 > 0 else "")
tot(ws2, r, 9, g_w4 if g_w4 > 0 else "")
tot(ws2, r, 10, g_running if g_running > 0 else "")
tot(ws2, r, 11, g_expected if g_expected > 0 else "")
tot(ws2, r, 12, g_pct_sub if pd.notna(g_pct_sub) else "—", nf="0.0%" if pd.notna(g_pct_sub) else None)

# ────────────────────────────────────────────────────────────
# SHEET 3: QTD ANALYSIS
# ────────────────────────────────────────────────────────────
ws3 = wb.create_sheet("3. QTD Analysis")
freeze(ws3, "A3")
r = 1

sect(
    ws3,
    r,
    1,
    f"QUARTER-TO-DATE ANALYSIS — {QTD_LABEL}  |  Baseline: {BASELINE_LABEL}",
    14,
)
r += 1
for c, h in enumerate(
    [
        "Sales Rep",
        "Region",
        "Territory",
        "Tier",
        BASELINE_LABEL,
        "QTD Target",
        "QTD Actual",
        "QTD Achievement %",
        "QTD vs Baseline",
        "Run Rate (Monthly Avg)",
        "Projected Quarter Total",
    ]
    + [MONTH_SHORT[m] for m in QTD_MONTHS],
    1,
):
    hdr(ws3, r, c, h)
r += 1

months_remaining = len(Q_MONTHS) - len(QTD_MONTHS)
for i, row in (
    active_reps.sort_values("QTD_Total", ascending=False)
    .reset_index(drop=True)
    .iterrows()
):
    alt = i % 2 == 1
    tier_bg = {"HIGH": C_GREEN, "MID": C_GOLD, "LOW": C_ORANGE}.get(
        row.get("Tier", ""), C_WHITE
    )
    run_rate = row["QTD_Total"] / len(QTD_MONTHS) if len(QTD_MONTHS) > 0 else 0
    projected = row["QTD_Total"] + (run_rate * months_remaining)
    datl(ws3, r, 1, row["Rep"], alt=alt, bold=True)
    datl(ws3, r, 2, row["Region"], alt=alt)
    datl(ws3, r, 3, row["Territory"], alt=alt)
    datl(ws3, r, 4, row.get("Tier", ""), bg=tier_bg)
    dat(ws3, r, 5, int(row.get(BASE_KEY, 0)), alt=alt)
    dat(ws3, r, 6, int(row.get("QTD_Target", 0)), alt=alt)
    dat(ws3, r, 7, int(row["QTD_Total"]), alt=alt, bold=True)
    datn(ws3, r, 8, row.get("QTD_Ach"), alt=alt, color_code=False)
    datn(ws3, r, 9, row.get("QTD_vs_Base"), alt=alt, color_code=True)
    dat(ws3, r, 10, int(run_rate), alt=alt)
    dat(
        ws3,
        r,
        11,
        int(projected),
        alt=alt,
        bg=C_GREEN if projected >= row.get("QTD_Target", 0) else C_ORANGE,
    )
    col = 12
    for m in QTD_MONTHS:
        ak = f"A_{m}_{RY}"
        dat(ws3, r, col, int(row.get(ak, 0)), alt=alt)
        col += 1
    r += 1

tot(ws3, r, 1, "GLOBAL TOTAL", left=True)
for c_ in [2, 3, 4]:
    tot(ws3, r, c_, "")
g_base = float(active_reps.get(BASE_KEY, pd.Series([0])).sum())
g_target = float(active_reps.get("QTD_Target", pd.Series([0])).sum())
g_actual = float(active_reps["QTD_Total"].sum())

tot(ws3, r, 5, int(g_base))
tot(ws3, r, 6, int(g_target))
tot(ws3, r, 7, int(g_actual))

g_ach = g_actual / g_target if g_target > 0 else np.nan
tot(ws3, r, 8, g_ach, nf="0.0%")

g_vs_base = pct_change(g_actual, g_base * len(QTD_MONTHS))
tot(ws3, r, 9, g_vs_base, nf="0.0%")

g_run_rate = g_actual / len(QTD_MONTHS) if len(QTD_MONTHS) > 0 else 0
tot(ws3, r, 10, int(g_run_rate))

g_projected = g_actual + (g_run_rate * months_remaining)
tot(ws3, r, 11, int(g_projected))

col_idx = 12
for m in QTD_MONTHS:
    ak = f"A_{m}_{RY}"
    m_sum = float(active_reps.get(ak, pd.Series([0])).sum())
    tot(ws3, r, col_idx, int(m_sum))
    col_idx += 1
r += 2

# Regional QTD summary
for region in REGIONS:
    rdf = active_reps[active_reps["Region"] == region]
    if len(rdf) == 0:
        continue
    sect(ws3, r, 1, f"QTD — {region.upper()}", 14)
    r += 1
    for c, h in enumerate(
        [
            "Sales Rep",
            "Territory",
            "Tier",
            BASELINE_LABEL,
            "QTD Target",
            "QTD Actual",
            "QTD Ach %",
            "QTD vs Base",
        ],
        1,
    ):
        hdr2(ws3, r, c, h)
    r += 1
    for i, (_, row) in enumerate(
        rdf.sort_values("QTD_Total", ascending=False).iterrows()
    ):
        alt = i % 2 == 1
        tier_bg = {"HIGH": C_GREEN, "MID": C_GOLD, "LOW": C_ORANGE}.get(
            row.get("Tier", ""), C_WHITE
        )
        datl(ws3, r, 1, row["Rep"], alt=alt, bold=True)
        datl(ws3, r, 2, row["Territory"], alt=alt)
        datl(ws3, r, 3, row.get("Tier", ""), bg=tier_bg)
        dat(ws3, r, 4, int(row.get(BASE_KEY, 0)), alt=alt)
        dat(ws3, r, 5, int(row.get("QTD_Target", 0)), alt=alt)
        dat(ws3, r, 6, int(row["QTD_Total"]), alt=alt, bold=True)
        datn(ws3, r, 7, row.get("QTD_Ach"), alt=alt, color_code=False)
        datn(ws3, r, 8, row.get("QTD_vs_Base"), alt=alt, color_code=True)
        r += 1
    tot(ws3, r, 1, f"{region} Total", left=True)
    for c_ in [2, 3]:
        tot(ws3, r, c_, "")
    r_base = float(rdf.get(BASE_KEY, pd.Series([0])).sum())
    r_target = float(rdf.get("QTD_Target", pd.Series([0])).sum())
    r_actual = float(rdf["QTD_Total"].sum())
    
    tot(ws3, r, 4, int(r_base))
    tot(ws3, r, 5, int(r_target))
    tot(ws3, r, 6, int(r_actual))
    
    r_ach = r_actual / r_target if r_target > 0 else np.nan
    tot(ws3, r, 7, r_ach, nf="0.0%")
    
    r_vs_base = pct_change(r_actual, r_base * len(QTD_MONTHS))
    tot(ws3, r, 8, r_vs_base, nf="0.0%")
    r += 2

widths(
    ws3,
    {
        "A": 22,
        "B": 18,
        "C": 20,
        "D": 10,
        "E": 16,
        "F": 14,
        "G": 14,
        "H": 14,
        "I": 14,
        "J": 14,
        "K": 16,
        "L": 12,
        "M": 12,
        "N": 12,
    },
)

# ────────────────────────────────────────────────────────────
# SHEET 4: REP RANKINGS
# ────────────────────────────────────────────────────────────
ws4 = wb.create_sheet("4. Rep Rankings")
freeze(ws4, "A3")
r = 1

sect(ws4, r, 1, f"SALES REP RANKINGS — {REPORT_LABEL} (Current) + {QTD_LABEL}", 14)
r += 1
for c, h in enumerate(
    [
        "Rank",
        "Sales Rep",
        "Region",
        "Territory",
        "Tier",
        f"{REPORT_LABEL}",
        "QTD Total",
        "QTD Target",
        "QTD Ach %",
        f"MoM % ({PRIOR_LABEL}→{REPORT_LABEL})",
        f"vs Baseline ({BASELINE_LABEL})",
    ],
    1,
):
    hdr(ws4, r, c, h)
r += 1

ranked = active_reps.sort_values("QTD_Total", ascending=False).reset_index(drop=True)
for i, row in ranked.iterrows():
    alt = i % 2 == 1
    bg = C_GOLD if i == 0 else None
    tier_bg = {"HIGH": C_GREEN, "MID": C_GOLD, "LOW": C_ORANGE}.get(
        row.get("Tier", ""), C_WHITE
    )
    dat(ws4, r, 1, i + 1, alt=alt, al="center", bg=bg)
    datl(ws4, r, 2, row["Rep"], alt=alt, bold=(i == 0), bg=bg)
    datl(ws4, r, 3, row["Region"], alt=alt, bg=bg)
    datl(ws4, r, 4, row["Territory"], alt=alt, bg=bg)
    datl(ws4, r, 5, row.get("Tier", ""), bg=tier_bg)
    dat(ws4, r, 6, int(row.get(CURRENT_KEY, 0)), alt=alt, bg=bg)
    dat(ws4, r, 7, int(row["QTD_Total"]), alt=alt, bold=True, bg=bg)
    dat(ws4, r, 8, int(row.get("QTD_Target", 0)), alt=alt, bg=bg)
    datn(ws4, r, 9, row.get("QTD_Ach"), alt=alt, color_code=False)
    datn(ws4, r, 10, row.get("MoM_Pct"), alt=alt, color_code=True, bold=True)
    datn(ws4, r, 11, row.get("vs_Base"), alt=alt, color_code=True)
    r += 1
tot(ws4, r, 1, "", left=True)
tot(ws4, r, 2, "GLOBAL TOTAL", left=True)
for c_ in [3, 4, 5]:
    tot(ws4, r, c_, "")
g_curr = float(ranked[CURRENT_KEY].sum()) if CURRENT_KEY in ranked.columns else 0.0
g_qtd = float(ranked["QTD_Total"].sum())
g_target = float(ranked["QTD_Target"].sum()) if "QTD_Target" in ranked.columns else 0.0
g_prior = float(ranked[PRIOR_KEY].sum()) if PRIOR_KEY in ranked.columns else 0.0
g_base = float(ranked[BASE_KEY].sum()) if BASE_KEY in ranked.columns else 0.0

tot(ws4, r, 6, int(g_curr))
tot(ws4, r, 7, int(g_qtd))
tot(ws4, r, 8, int(g_target))

g_ach = g_qtd / g_target if g_target > 0 else np.nan
tot(ws4, r, 9, g_ach, nf="0.0%")

g_mom = pct_change(g_curr, g_prior)
tot(ws4, r, 10, g_mom, nf="0.0%")

g_vs_base = pct_change(g_curr, g_base)
tot(ws4, r, 11, g_vs_base, nf="0.0%")
r += 2

widths(
    ws4,
    {
        "A": 6,
        "B": 22,
        "C": 18,
        "D": 20,
        "E": 10,
        "F": 16,
        "G": 14,
        "H": 14,
        "I": 13,
        "J": 20,
        "K": 20,
    },
)

r += 3
# ── INSIGHT 1: REP PRODUCTIVITY & EFFICIENCY METRICS ──
sect(ws4, r, 1, "💡 REP PRODUCTIVITY & EFFICIENCY METRICS", 11)
r += 1
datl(
    ws4,
    r,
    1,
    "What is this? This shows how efficiently each rep manages their distributor network.",
    11,
)
datl(
    ws4,
    r,
    2,
    "Why it matters: Identify best practices, find reps who maximize volume per distributor, spot over-reliance.",
)
r += 2

efficiency_df = calc_rep_efficiency()
for c, h in enumerate(
    [
        "Sales Rep",
        "Region",
        "Bottles/Active Dist",
        "Bottles/Listed Dist",
        "Retention Rate %",
        "Utilization %",
    ],
    1,
):
    hdr2(ws4, r, c, h)
r += 1
for i, row in efficiency_df.head(10).iterrows():
    alt = i % 2 == 1
    datl(ws4, r, 1, row["Rep"], alt=alt, bold=(i == 0))
    datl(ws4, r, 2, row["Region"], alt=alt)
    dat(ws4, r, 3, row["Vol_Per_Active"], alt=alt, bold=(i == 0))
    dat(ws4, r, 4, row["Vol_Per_Listed"], alt=alt)
    datn(
        ws4,
        r,
        5,
        row["Retention_Rate"] / 100 if row["Retention_Rate"] > 0 else 0,
        alt=alt,
    )
    datn(ws4, r, 6, row["Utilization"] / 100 if row["Utilization"] > 0 else 0, alt=alt)
    r += 1
r += 1

# ── INSIGHT 2: GROWTH TRAJECTORY ──────────────────────
sect(ws4, r, 1, "💡 GROWTH TRAJECTORY — Momentum Analysis", 11)
r += 1
datl(
    ws4,
    r,
    1,
    "What is this? Shows if a rep is accelerating, steady, or decelerating in performance.",
    11,
)
datl(
    ws4,
    r,
    2,
    "Why it matters: Identify reps with positive momentum (support them) vs those losing steam (intervention needed).",
)
r += 2

trajectory_df = calc_growth_trajectory()
for c, h in enumerate(
    ["Sales Rep", "Region", "Trend", "Current MoM %", "QTD Growth %"], 1
):
    hdr2(ws4, r, c, h)
r += 1
for i, row in trajectory_df.iterrows():
    alt = i % 2 == 1
    datl(ws4, r, 1, row["Rep"], alt=alt)
    datl(ws4, r, 2, row["Region"], alt=alt)
    datl(ws4, r, 3, row["Trend"], alt=alt, bold=True)
    datn(ws4, r, 4, row["MoM_Current"], alt=alt, color_code=True)
    datn(ws4, r, 5, row["QTD_Growth"], alt=alt, color_code=True)
    r += 1
r += 1

widths(
    ws4,
    {
        "A": 22,
        "B": 18,
        "C": 20,
        "D": 20,
        "E": 18,
        "F": 16,
        "G": 14,
        "H": 14,
        "I": 13,
        "J": 20,
        "K": 20,
    },
)

# ────────────────────────────────────────────────────────────
# SHEET 5: SKU ANALYSIS
# ────────────────────────────────────────────────────────────
ws5 = wb.create_sheet("5. SKU Analysis")
freeze(ws5, "A3")
r = 1

sect(ws5, r, 1, f"SKU ANALYSIS — {QTD_LABEL}  |  Current: {REPORT_LABEL}", 12)
r += 1

# Global SKU table
for c, h in enumerate(
    [
        "Rank",
        "SKU",
        "Speed",
        BASELINE_LABEL,
        "QTD Volume",
        "% of QTD Total",
        "MoM % (Curr vs Prior)",
        "vs Baseline",
    ]
    + [MONTH_SHORT[m] for m in QTD_MONTHS],
    1,
):
    hdr(ws5, r, c, h)
r += 1

spd_bg = {"FAST": C_GREEN, "MID": C_GOLD, "SLOW": C_RED}

# Build comprehensive SKU table
sku_summary = {}
for m, y in all_months_yr + ([(RM, RY), (PRIOR_M, PRIOR_Y)]):
    sub = (
        sku_raw[(sku_raw["Year"] == y) & (sku_raw["Month"] == m)]
        .groupby("SKU")["Volume"]
        .sum()
    )
    for sku_name, vol in sub.items():
        if sku_name not in sku_summary:
            sku_summary[sku_name] = {}
        sku_summary[sku_name][f"{m}_{y}"] = vol

all_skus = list(sku_global_qtd["SKU"])
for sku_name in all_skus:
    row_data = sku_summary.get(sku_name, {})
    qtd_v = sku_global_qtd[sku_global_qtd["SKU"] == sku_name]["QTD_Vol"].sum()
    speed = (
        sku_global_qtd[sku_global_qtd["SKU"] == sku_name]["Speed"].values[0]
        if len(sku_global_qtd[sku_global_qtd["SKU"] == sku_name]) > 0
        else "MID"
    )
    base_v = row_data.get(f"{BASELINE_M}_{BASELINE_Y}", 0)
    curr_v = row_data.get(f"{RM}_{RY}", 0)
    prior_v = row_data.get(f"{PRIOR_M}_{PRIOR_Y}", 0)
    rank_i = all_skus.index(sku_name)
    alt = rank_i % 2 == 1
    dat(ws5, r, 1, rank_i + 1, alt=alt, al="center")
    datl(ws5, r, 2, sku_name, alt=alt, bold=True)
    datl(ws5, r, 3, speed, bg=spd_bg.get(speed, C_WHITE))
    dat(ws5, r, 4, int(base_v), alt=alt)
    dat(ws5, r, 5, int(qtd_v), alt=alt, bold=True)
    datn(ws5, r, 6, qtd_v / total_qtd_vol if total_qtd_vol > 0 else 0, alt=alt)
    datn(ws5, r, 7, pct_change(curr_v, prior_v), alt=alt, color_code=True, bold=True)
    datn(ws5, r, 8, pct_change(curr_v, base_v), alt=alt, color_code=True)
    col = 9
    for m in QTD_MONTHS:
        dat(ws5, r, col, int(row_data.get(f"{m}_{RY}", 0)), alt=alt)
        col += 1
    r += 1

tot(ws5, r, 1, "", left=True)
tot(ws5, r, 2, "GLOBAL TOTAL", left=True)
tot(ws5, r, 3, "")
g_base = float(sum(sku_summary.get(s, {}).get(f"{BASELINE_M}_{BASELINE_Y}", 0) for s in all_skus))
g_qtd = float(total_qtd_vol)
g_curr = float(sum(sku_summary.get(s, {}).get(f"{RM}_{RY}", 0) for s in all_skus))
g_prior = float(sum(sku_summary.get(s, {}).get(f"{PRIOR_M}_{PRIOR_Y}", 0) for s in all_skus))

tot(ws5, r, 4, int(g_base))
tot(ws5, r, 5, int(g_qtd))
tot(ws5, r, 6, 1.0, nf="0.0%")

g_mom = pct_change(g_curr, g_prior)
tot(ws5, r, 7, g_mom, nf="0.0%")

g_vs_base = pct_change(g_curr, g_base)
tot(ws5, r, 8, g_vs_base, nf="0.0%")

col_idx = 9
for m in QTD_MONTHS:
    m_sum = float(sum(sku_summary.get(s, {}).get(f"{m}_{RY}", 0) for s in all_skus))
    tot(ws5, r, col_idx, int(m_sum))
    col_idx += 1
r += 2

# Regional top 5 SKU
for region in REGIONS:
    rdf_sku = (
        sku_qtd[sku_qtd["Region"] == region]
        .groupby("SKU")["QTD_Vol"]
        .sum()
        .sort_values(ascending=False)
        .reset_index()
        .head(5)
    )
    if len(rdf_sku) == 0:
        continue
    reg_tot = rdf_sku["QTD_Vol"].sum()
    sect(ws5, r, 1, f"TOP 5 SKUs — {region.upper()}", 12)
    r += 1
    for c, h in enumerate(["Rank", "SKU", "QTD Volume", "% of Region"], 1):
        hdr2(ws5, r, c, h)
    r += 1
    for i, sr in rdf_sku.iterrows():
        ii = list(rdf_sku.index).index(i)
        alt = ii % 2 == 1
        dat(ws5, r, 1, ii + 1, alt=alt, al="center")
        datl(ws5, r, 2, sr["SKU"], alt=alt, bold=(ii == 0))
        dat(ws5, r, 3, int(sr["QTD_Vol"]), alt=alt, bold=True)
        datn(ws5, r, 4, sr["QTD_Vol"] / reg_tot if reg_tot > 0 else 0, alt=alt)
        r += 1
    r += 1

r += 1
# ── INSIGHT 3: SKU CONCENTRATION & DIVERSIFICATION ──────
sect(ws5, r, 1, "💡 SKU CONCENTRATION & DIVERSIFICATION RISK", 12)
r += 1
datl(
    ws5,
    r,
    1,
    "What is this? Shows which reps are over-reliant on 1-2 SKUs vs those with balanced portfolio.",
    12,
)
datl(
    ws5,
    r,
    2,
    "Why it matters: High concentration = risk. If top SKU struggles, rep suffers. Diversification = resilience.",
)
r += 2

sku_conc_df = calc_sku_concentration()
for c, h in enumerate(
    ["Sales Rep", "Region", "Top SKU", "Top 3 SKU %", "Risk Level"], 1
):
    hdr2(ws5, r, c, h)
r += 1
for i, row in sku_conc_df.iterrows():
    alt = i % 2 == 1
    risk_bg = (
        C_RED
        if "HIGH" in row["Risk_Level"]
        else (C_GOLD if "MODERATE" in row["Risk_Level"] else C_GREEN)
    )
    datl(ws5, r, 1, row["Rep"], alt=alt)
    datl(ws5, r, 2, row["Region"], alt=alt)
    datl(ws5, r, 3, row["Top_SKU"], alt=alt, bold=True)
    datn(ws5, r, 4, row["Top3_Pct"] / 100 if row["Top3_Pct"] > 0 else 0, alt=alt)
    datl(ws5, r, 5, row["Risk_Level"], bg=risk_bg, bold=True)
    r += 1
r += 1

# ── INSIGHT 4: SKU KNOWLEDGE GAPS & CROSS-SELL OPPORTUNITIES ──
sect(ws5, r, 1, "💡 SKU EXPERTISE & PEER LEARNING", 11)
r += 1
datl(
    ws5,
    r,
    1,
    "What is this? Identifies which reps are experts in which SKUs (mentors) and opportunities for knowledge transfer.",
    11,
)
datl(
    ws5,
    r,
    2,
    "Why it matters: Share best practices. Weak reps can learn from strong performers in specific SKUs.",
)
r += 2

sku_opp = calc_sku_opportunities()
for c, h in enumerate(
    ["SKU", "Expert Rep", "Their Volume", "Cross-Sell Opportunity"], 1
):
    hdr2(ws5, r, c, h)
r += 1
for i, row in sku_opp.iterrows():
    alt = i % 2 == 1
    datl(ws5, r, 1, row["SKU"], alt=alt, bold=True)
    datl(ws5, r, 2, row["Top_Rep"], alt=alt)
    dat(ws5, r, 3, row["Vol"], alt=alt)
    datl(ws5, r, 4, row["Opportunity"], alt=alt)
    r += 1
r += 1

widths(
    ws5,
    {
        "A": 6,
        "B": 20,
        "C": 16,
        "D": 18,
        "E": 16,
        "F": 14,
        "G": 18,
        "H": 14,
        "I": 12,
        "J": 12,
        "K": 12,
    },
)

# ────────────────────────────────────────────────────────────
# SHEET 6: REGIONAL PERFORMANCE
# ────────────────────────────────────────────────────────────
ws6 = wb.create_sheet("6. Regional Performance")
freeze(ws6, "A3")
r = 1

sect(
    ws6, r, 1, f"REGIONAL PERFORMANCE — {QTD_LABEL}  |  Baseline: {BASELINE_LABEL}", 12
)
r += 1
for c, h in enumerate(
    [
        "Region",
        "Territories",
        "Active Reps",
        BASELINE_LABEL,
        "QTD Actual",
        "QTD Target",
        "QTD Ach %",
        "QTD vs Base",
        "MoM % (Curr)",
    ],
    1,
):
    hdr(ws6, r, c, h)
r += 1

for i, region in enumerate(REGIONS):
    rdf = active_reps[active_reps["Region"] == region]
    if len(rdf) == 0:
        continue
    alt = i % 2 == 1
    base_t = rdf[BASE_KEY].sum() if BASE_KEY in rdf.columns else 0
    qtd_t = rdf["QTD_Total"].sum()
    qtd_tgt = rdf.get("QTD_Target", pd.Series([0])).sum()
    curr_t = rdf[CURRENT_KEY].sum() if CURRENT_KEY in rdf.columns else 0
    prior_t = rdf[PRIOR_KEY].sum() if PRIOR_KEY in rdf.columns else 0
    qtd_ach = qtd_t / qtd_tgt if qtd_tgt > 0 else np.nan
    qtd_base = pct_change(qtd_t, base_t * len(QTD_MONTHS))
    mom = pct_change(curr_t, prior_t)
    datl(ws6, r, 1, region, bold=True, alt=alt)
    dat(ws6, r, 2, len(rdf["Territory"].unique()), alt=alt, al="center")
    dat(ws6, r, 3, len(rdf), alt=alt, al="center")
    dat(ws6, r, 4, int(base_t), alt=alt)
    dat(ws6, r, 5, int(qtd_t), alt=alt, bold=True)
    dat(ws6, r, 6, int(qtd_tgt), alt=alt)
    datn(ws6, r, 7, qtd_ach, alt=alt, color_code=False)
    datn(ws6, r, 8, qtd_base, alt=alt, color_code=True)
    datn(ws6, r, 9, mom, alt=alt, color_code=True)
    r += 1

# Global total
g_base = active_reps[BASE_KEY].sum() if BASE_KEY in active_reps.columns else 0
g_qtd = active_reps["QTD_Total"].sum()
g_tgt = active_reps.get("QTD_Target", pd.Series([0])).sum()
g_curr = active_reps[CURRENT_KEY].sum() if CURRENT_KEY in active_reps.columns else 0
g_prior = active_reps[PRIOR_KEY].sum() if PRIOR_KEY in active_reps.columns else 0
tot(ws6, r, 1, "GLOBAL TOTAL", left=True)
tot(ws6, r, 2, len(active_reps["Territory"].unique()))
tot(ws6, r, 3, len(active_reps))
tot(ws6, r, 4, int(g_base))
tot(ws6, r, 5, int(g_qtd))
tot(ws6, r, 6, int(g_tgt))

g_ach = float(g_qtd) / float(g_tgt) if g_tgt > 0 else np.nan
tot(ws6, r, 7, g_ach, nf="0.0%")

g_vs_base = pct_change(g_qtd, g_base * len(QTD_MONTHS))
tot(ws6, r, 8, g_vs_base, nf="0.0%")

g_mom = pct_change(g_curr, g_prior)
tot(ws6, r, 9, g_mom, nf="0.0%")
r += 2

# Territory detail
sect(ws6, r, 1, "TERRITORY DETAIL", 12)
r += 1
for c, h in enumerate(
    [
        "Territory",
        "Sales Rep",
        "Region",
        "Tier",
        BASELINE_LABEL,
        "QTD Actual",
        "MoM %",
        "QTD vs Base",
    ],
    1,
):
    hdr2(ws6, r, c, h)
r += 1
for i, (_, row) in enumerate(
    active_reps.sort_values(["Region", "QTD_Total"], ascending=[True, False]).iterrows()
):
    alt = i % 2 == 1
    tier_bg = {"HIGH": C_GREEN, "MID": C_GOLD, "LOW": C_ORANGE}.get(
        row.get("Tier", ""), C_WHITE
    )
    datl(ws6, r, 1, row["Territory"], alt=alt)
    datl(ws6, r, 2, row["Rep"], alt=alt, bold=True)
    datl(ws6, r, 3, row["Region"], alt=alt)
    datl(ws6, r, 4, row.get("Tier", ""), bg=tier_bg)
    dat(ws6, r, 5, int(row.get(BASE_KEY, 0)), alt=alt)
    dat(ws6, r, 6, int(row["QTD_Total"]), alt=alt, bold=True)
    datn(ws6, r, 7, row.get("MoM_Pct"), alt=alt, color_code=True)
    datn(ws6, r, 8, row.get("QTD_vs_Base"), alt=alt, color_code=True)
    r += 1

r += 2
# ── INSIGHT 5: REGIONAL OPPORTUNITIES & GAPS ──────────
sect(ws6, r, 1, "💡 REGIONAL OPPORTUNITIES & PERFORMANCE GAPS", 12)
r += 1
datl(
    ws6,
    r,
    1,
    "What is this? High-level regional analysis showing growth momentum, churn issues, and support needs.",
    12,
)
datl(
    ws6,
    r,
    2,
    "Why it matters: Identify regions that are growing (protect & push) vs regions losing distributors (urgent intervention).",
)
r += 2

regional_df = calc_regional_opportunities()
for c, h in enumerate(
    [
        "Region",
        "Reps",
        "Growth Rate %",
        "Distributors Churned",
        "Distributors Onboarded",
        "Opportunity",
    ],
    1,
):
    hdr2(ws6, r, c, h)
r += 1
for i, row in regional_df.iterrows():
    alt = i % 2 == 1
    opp_bg = (
        C_GREEN
        if "HIGH GROWTH" in row["Opportunity"]
        else (C_RED if "NEEDS SUPPORT" in row["Opportunity"] else C_GOLD)
    )
    datn(ws6, r, 1, 0, alt=alt)  # Placeholder
    ws6.cell(r, 1, row["Region"]).font = fnt(C_NAVY, True)
    ws6.cell(r, 1).fill = fill(C_LBLUE if not alt else C_ALT)
    dat(ws6, r, 2, row["Reps"], alt=alt, al="center")
    datn(ws6, r, 3, row["Growth_Rate"], alt=alt, color_code=True)
    dat(
        ws6,
        r,
        4,
        row["Churned"],
        alt=alt,
        al="center",
        bg=C_RED if row["Churned"] > 0 else None,
    )
    dat(
        ws6,
        r,
        5,
        row["Onboarded"],
        alt=alt,
        al="center",
        bg=C_GREEN if row["Onboarded"] > 0 else None,
    )
    datl(ws6, r, 6, row["Opportunity"], alt=alt, bold=True, bg=opp_bg)
    r += 1
r += 1

widths(
    ws6,
    {"A": 20, "B": 22, "C": 18, "D": 16, "E": 18, "F": 18, "G": 14, "H": 14, "I": 14},
)

# ────────────────────────────────────────────────────────────
# SHEET 7: DISTRIBUTOR RANKINGS
# ────────────────────────────────────────────────────────────
ws7 = wb.create_sheet("7. Distributor Rankings")
freeze(ws7, "A3")
r = 1

sect(ws7, r, 1, f"TOP DISTRIBUTORS — {REPORT_LABEL} + {QTD_LABEL}", 12)
r += 1
for c, h in enumerate(
    [
        "Rank",
        "Distributor",
        "Sales Rep",
        "Region",
        "Territory",
        "Status",
        REPORT_LABEL,
        "QTD Volume",
        "Window Active Months",
        "Prev Window Active",
    ],
    1,
):
    hdr(ws7, r, c, h)
r += 1

all_distributors = dealer_combined.sort_values("QTD_Vol", ascending=False).reset_index(
    drop=True
)

# Track top 20 distributor names for highlighting
top_20_names = set(all_distributors.head(20)["Distributor"])

st_bg = {
    "Retained": C_GREEN,
    "Onboarded": C_GOLD,
    "Reactivated": C_LBLUE,
    "Churned": C_RED,
    "Inactive": C_ALT,
}
for i, row in all_distributors.iterrows():
    alt = i % 2 == 1
    # Highlight if in top 20
    bg = C_GOLD if row["Distributor"] in top_20_names else None
    dat(ws7, r, 1, i + 1, alt=alt, al="center", bg=bg)
    datl(
        ws7,
        r,
        2,
        row["Distributor"],
        alt=alt,
        bold=(row["Distributor"] in top_20_names),
        bg=bg,
    )
    datl(ws7, r, 3, row["Rep"], alt=alt, bg=bg)
    datl(ws7, r, 4, row["Region"], alt=alt, bg=bg)
    datl(ws7, r, 5, row["Territory"], alt=alt, bg=bg)
    datl(ws7, r, 6, row["Status"], bg=st_bg.get(row["Status"], C_WHITE))
    dat(ws7, r, 7, int(row["Curr_Vol"]), alt=alt, bg=bg)
    dat(ws7, r, 8, int(row["QTD_Vol"]), alt=alt, bold=True, bg=bg)
    dat(ws7, r, 9, int(row["W_curr_n"]), alt=alt, al="center")
    dat(ws7, r, 10, int(row["W_prev_n"]), alt=alt, al="center")
    r += 1
r += 1

# Regional top 10
for region in REGIONS:
    rdf = (
        dealer_combined[dealer_combined["Region"] == region]
        .sort_values("QTD_Vol", ascending=False)
        .head(10)
        .reset_index(drop=True)
    )
    if len(rdf) == 0:
        continue
    sect(ws7, r, 1, f"TOP 10 — {region.upper()}", 12)
    r += 1
    for c, h in enumerate(
        [
            "Rank",
            "Distributor",
            "Sales Rep",
            "Territory",
            "Status",
            REPORT_LABEL,
            "QTD Volume",
        ],
        1,
    ):
        hdr2(ws7, r, c, h)
    r += 1
    for i, row in rdf.iterrows():
        alt = i % 2 == 1
        bg = C_GOLD if i == 0 else None
        dat(ws7, r, 1, i + 1, alt=alt, al="center", bg=bg)
        datl(ws7, r, 2, row["Distributor"], alt=alt, bold=(i == 0), bg=bg)
        datl(ws7, r, 3, row["Rep"], alt=alt, bg=bg)
        datl(ws7, r, 4, row["Territory"], alt=alt, bg=bg)
        datl(ws7, r, 5, row["Status"], bg=st_bg.get(row["Status"], C_WHITE))
        dat(ws7, r, 6, int(row["Curr_Vol"]), alt=alt, bg=bg)
        dat(ws7, r, 7, int(row["QTD_Vol"]), alt=alt, bold=True, bg=bg)
        r += 1
    r += 1

r += 2
# ── INSIGHT 6: DISTRIBUTOR CONCENTRATION RISK ─────────
sect(ws7, r, 1, "💡 DISTRIBUTOR CONCENTRATION RISK ANALYSIS", 12)
r += 1
datl(
    ws7,
    r,
    1,
    "What is this? Measures how dependent you are on top distributors. High concentration = high risk.",
    12,
)
datl(
    ws7,
    r,
    2,
    "Why it matters: If top distributor churns, significant impact. Diversification = resilience.",
)
r += 2

top5_pct, herfindahl, risk, top5_df = calc_distributor_concentration()

datl(ws7, r, 1, "Concentration Metrics:", bold=True)
dat(ws7, r, 2, f"Top 5 Distributors: {top5_pct:.1f}% of volume", al="left")
r += 1
datl(ws7, r, 1, "")
dat(
    ws7,
    r,
    2,
    f"Herfindahl Index: {herfindahl:.3f} (0=diversified, 1=single supplier)",
    al="left",
)
r += 1
datl(ws7, r, 1, "")
dat(ws7, r, 2, f"Risk Level: {risk}", al="left", bold=True)
r += 2

for c, h in enumerate(
    ["Rank", "Distributor", "Sales Rep", "Region", "QTD Volume", "% of Total"], 1
):
    hdr2(ws7, r, c, h)
r += 1
for i, (_, row) in enumerate(top5_df.iterrows()):
    alt = i % 2 == 1
    pct_total = (
        (row["QTD_Vol"] / dealer_combined["QTD_Vol"].sum() * 100)
        if dealer_combined["QTD_Vol"].sum() > 0
        else 0
    )
    dat(ws7, r, 1, i + 1, alt=alt, al="center")
    datl(ws7, r, 2, row["Distributor"], alt=alt, bold=True)
    datl(ws7, r, 3, row["Rep"], alt=alt)
    datl(ws7, r, 4, row["Region"], alt=alt)
    dat(ws7, r, 5, int(row["QTD_Vol"]), alt=alt)
    datn(ws7, r, 6, pct_total / 100, alt=alt)
    r += 1
r += 1

widths(
    ws7,
    {
        "A": 6,
        "B": 25,
        "C": 22,
        "D": 18,
        "E": 18,
        "F": 14,
        "G": 14,
        "H": 14,
        "I": 14,
        "J": 14,
    },
)

# ────────────────────────────────────────────────────────────
# SHEET 8: ONBOARDING & CHURN
# ────────────────────────────────────────────────────────────
ws8 = wb.create_sheet("8. Onboarding & Churn")
freeze(ws8, "A3")
r = 1

win_curr_label = " | ".join(f"{MONTH_SHORT[m]} {y}" for m, y in rolling_3)
win_prev_label = " | ".join(f"{MONTH_SHORT[m]} {y}" for m, y in rolling_3_prev)
sect(
    ws8,
    r,
    1,
    f"DISTRIBUTOR ONBOARDING & CHURN  |  Current Window: {win_curr_label}  |  Prior Window: {win_prev_label}",
    14,
)
r += 1
sect(
    ws8,
    r,
    1,
    f"Active = ≥{CONFIG['active_threshold']} purchases in 3-month window | Onboarded = inactive in prior window, active in current | Churned = active in prior, inactive in current",
    14,
)
r += 1

for c, h in enumerate(
    [
        "Sales Rep",
        "Region",
        "Territory",
        "Prev Window Active",
        "Curr Window Active",
        "Retained",
        "Onboarded",
        "Churned",
        "Inactive",
        "Net Change",
        "Onboard Rate",
        "Churn Rate",
    ],
    1,
):
    hdr(ws8, r, c, h)
r += 1

churn_rows = []
for _, reprow in active_reps.sort_values(
    ["Region", "QTD_Total"], ascending=[True, False]
).iterrows():
    rname = reprow["Rep"]
    rdf = dealer_combined[dealer_combined["Rep"] == rname]
    w_prev = int(rdf["W_prev"].sum())
    w_curr = int(rdf["W_curr"].sum())
    ret = (rdf["Status"] == "Retained").sum()
    onb = (rdf["Status"] == "Onboarded").sum()
    chu = (rdf["Status"] == "Churned").sum()
    inac = (rdf["Status"] == "Inactive").sum()
    net = int(onb - chu)
    churn_rows.append(
        {
            "Rep": rname,
            "Region": reprow["Region"],
            "Territory": reprow["Territory"],
            "W_prev": w_prev,
            "W_curr": w_curr,
            "Ret": ret,
            "Onb": onb,
            "Chu": chu,
            "Inac": inac,
            "Net": net,
        }
    )

for i, row in enumerate(churn_rows):
    alt = i % 2 == 1
    datl(ws8, r, 1, row["Rep"], alt=alt)
    datl(ws8, r, 2, row["Region"], alt=alt)
    datl(ws8, r, 3, row["Territory"], alt=alt)
    dat(ws8, r, 4, row["W_prev"], alt=alt, al="center")
    dat(ws8, r, 5, row["W_curr"], alt=alt, al="center")
    dat(ws8, r, 6, row["Ret"], alt=alt, bg=C_GREEN if row["Ret"] > 0 else None)
    dat(ws8, r, 7, row["Onb"], alt=alt, bg=C_GOLD if row["Onb"] > 0 else None)
    dat(ws8, r, 8, row["Chu"], alt=alt, bg=C_RED if row["Chu"] > 0 else None)
    dat(ws8, r, 9, row["Inac"], alt=alt)
    net_bg = C_GREEN if row["Net"] > 0 else (C_RED if row["Net"] < 0 else None)
    dat(
        ws8,
        r,
        10,
        row["Net"],
        bold=True,
        bg=net_bg,
        color=C_DKGRN if row["Net"] > 0 else (C_DKRED if row["Net"] < 0 else None),
    )
    datn(
        ws8, r, 11, row["Onb"] / row["W_prev"] if row["W_prev"] > 0 else np.nan, alt=alt
    )
    datn(
        ws8,
        r,
        12,
        row["Chu"] / row["W_prev"] if row["W_prev"] > 0 else np.nan,
        alt=alt,
        color_code=True,
    )
    r += 1

cs = pd.DataFrame(churn_rows)
tot(ws8, r, 1, "GLOBAL TOTAL", left=True)
for c_ in [2, 3]:
    tot(ws8, r, c_, "")
if not cs.empty and "W_prev" in cs.columns:
    for c_, col in enumerate(["W_prev", "W_curr", "Ret", "Onb", "Chu", "Inac", "Net"], 4):
        tot(ws8, r, c_, int(cs[col].sum()) if col in cs.columns else 0)
else:
    for c_ in range(4, 11):
        tot(ws8, r, c_, 0)
for c_ in [11, 12]:
    tot(ws8, r, c_, "")
r += 2

# Onboarding detail
sect(ws8, r, 1, "ONBOARDED DISTRIBUTORS (active in current window, not prior)", 14)
r += 1
for c, h in enumerate(
    [
        "Distributor",
        "Sales Rep",
        "Region",
        "Territory",
        "Curr Window Active Months",
        "QTD Volume",
    ],
    1,
):
    hdr(ws8, r, c, h)
r += 1
onb_df = (
    dealer_combined[dealer_combined["Status"] == "Onboarded"]
    .sort_values("QTD_Vol", ascending=False)
    .reset_index(drop=True)
)
for i, row in onb_df.iterrows():
    alt = i % 2 == 1
    datl(ws8, r, 1, row["Distributor"], bold=True, alt=alt)
    datl(ws8, r, 2, row["Rep"], alt=alt)
    datl(ws8, r, 3, row["Region"], alt=alt)
    datl(ws8, r, 4, row["Territory"], alt=alt)
    dat(ws8, r, 5, int(row["W_curr_n"]), alt=alt, al="center", bg=C_GREEN)
    dat(ws8, r, 6, int(row["QTD_Vol"]), alt=alt, bold=True)
    r += 1
r += 2

# Churn detail
sect(ws8, r, 1, "CHURNED DISTRIBUTORS (active in prior window, not current)", 14)
r += 1
for c, h in enumerate(
    [
        "Distributor",
        "Sales Rep",
        "Region",
        "Territory",
        "Prior Window Active Months",
        "QTD Volume",
    ],
    1,
):
    hdr(ws8, r, c, h)
r += 1
chu_df = (
    dealer_combined[dealer_combined["Status"] == "Churned"]
    .sort_values("QTD_Vol", ascending=False)
    .reset_index(drop=True)
)
for i, row in chu_df.iterrows():
    alt = i % 2 == 1
    datl(ws8, r, 1, row["Distributor"], bold=True, bg=C_RED)
    datl(ws8, r, 2, row["Rep"], alt=alt)
    datl(ws8, r, 3, row["Region"], alt=alt)
    datl(ws8, r, 4, row["Territory"], alt=alt)
    dat(ws8, r, 5, int(row["W_prev_n"]), alt=alt, al="center", bg=C_ORANGE)
    dat(ws8, r, 6, int(row["QTD_Vol"]), alt=alt)
    r += 1

r += 2
# ── INSIGHT 7: INACTIVE DISTRIBUTOR ANALYSIS (Reactivation Targets) ──
sect(ws8, r, 1, "💡 REACTIVATION OPPORTUNITIES", 12)
r += 1
datl(
    ws8,
    r,
    1,
    "What is this? Distributors that were recently active but are now inactive — high-value reactivation targets.",
    12,
)
datl(
    ws8,
    r,
    2,
    "Why it matters: These were working relationships. Low effort to reactivate vs acquiring new distributors.",
)
r += 2

inactive_opps = calc_inactive_opportunities()
if len(inactive_opps) > 0:
    for c, h in enumerate(
        [
            "Distributor",
            "Sales Rep",
            "Region",
            "QTD Volume (Historical)",
            "Months Since Active",
        ],
        1,
    ):
        hdr2(ws8, r, c, h)
    r += 1
    for i, (_, row) in enumerate(inactive_opps.iterrows()):
        alt = i % 2 == 1
        datl(ws8, r, 1, row["Distributor"], alt=alt, bold=True, bg=C_GOLD)
        datl(ws8, r, 2, row["Rep"], alt=alt)
        datl(ws8, r, 3, row["Region"], alt=alt)
        dat(ws8, r, 4, int(row["QTD_Vol"]), alt=alt, bold=True)
        dat(ws8, r, 5, int(row["W_prev_n"]), alt=alt, al="center")
        r += 1
else:
    datl(ws8, r, 1, "No inactive distributors available for reactivation", alt=False)
    r += 1
r += 2

# ── INSIGHT 8: DISTRIBUTOR HEALTH DASHBOARD ──────────────
sect(ws8, r, 1, "💡 DISTRIBUTOR HEALTH DASHBOARD", 12)
r += 1
datl(
    ws8,
    r,
    1,
    "What is this? Categorizes all distributors by health status (at-risk, recovering, stable, star).",
    12,
)
datl(
    ws8,
    r,
    2,
    "Why it matters: Proactive management. Prevent churn of stars, support at-risk, nurture recovering accounts.",
)
r += 2

health_df = calc_distributor_health()
health_summary = health_df["Health"].value_counts()

for c, h in enumerate(["Health Status", "Count", ""], 1):
    hdr2(ws8, r, c, h)
r += 1
status_colors = {
    "STAR ⭐": C_GREEN,
    "STABLE": C_GOLD,
    "RECOVERING 📈": C_GOLD,
    "AT RISK ⚠️": C_RED,
    "INACTIVE": C_ALT,
}
for status in ["STAR ⭐", "STABLE", "RECOVERING 📈", "AT RISK ⚠️", "INACTIVE"]:
    count = health_summary.get(status, 0)
    datl(ws8, r, 1, status, bg=status_colors.get(status, C_WHITE), bold=True)
    dat(ws8, r, 2, int(count), al="center", bold=True)
    r += 1
r += 1

widths(
    ws8,
    {
        "A": 25,
        "B": 22,
        "C": 16,
        "D": 20,
        "E": 14,
        "F": 14,
        "G": 14,
        "H": 14,
        "I": 12,
        "J": 14,
        "K": 14,
        "L": 13,
    },
)

# ────────────────────────────────────────────────────────────
# SHEETS 9–13: ACTIVE DISTRIBUTORS, COVERAGE, SALES FORCE,
#              SKU INSIGHTS, GROWTH DIAGNOSTICS
# (These mirror the original logic, adapted to dynamic months)
# ────────────────────────────────────────────────────────────

# SHEET 9: Active Distributors
ws9 = wb.create_sheet("9. Active Distributors")
freeze(ws9, "A3")
r = 1
sect(
    ws9,
    r,
    1,
    f"ACTIVE DISTRIBUTORS & NET ADD/LOSS  |  Windows: Prev={win_prev_label}  Curr={win_curr_label}",
    12,
)
r += 1
for c, h in enumerate(
    [
        "Sales Rep",
        "Region",
        "Territory",
        "Total Listed",
        "Prev Window Active",
        "Prev Active %",
        "Curr Window Active",
        "Curr Active %",
        "Net Add/Loss",
        "Change %",
    ],
    1,
):
    hdr(ws9, r, c, h)
r += 1
act_rows = []
for _, reprow in active_reps.sort_values(
    ["Region", "QTD_Total"], ascending=[True, False]
).iterrows():
    rname = reprow["Rep"]
    rdf = dealer_combined[dealer_combined["Rep"] == rname]
    tot_d = len(rdf)
    w_prev = int(rdf["W_prev"].sum())
    w_curr = int(rdf["W_curr"].sum())
    net = w_curr - w_prev
    act_rows.append(
        {
            "Rep": rname,
            "Region": reprow["Region"],
            "Territory": reprow["Territory"],
            "Total": tot_d,
            "W_prev": w_prev,
            "W_curr": w_curr,
            "Net": net,
        }
    )

for i, row in enumerate(act_rows):
    alt = i % 2 == 1
    datl(ws9, r, 1, row["Rep"], alt=alt)
    datl(ws9, r, 2, row["Region"], alt=alt)
    datl(ws9, r, 3, row["Territory"], alt=alt)
    dat(ws9, r, 4, row["Total"], alt=alt, al="center")
    dat(ws9, r, 5, row["W_prev"], alt=alt, al="center")
    datn(ws9, r, 6, row["W_prev"] / row["Total"] if row["Total"] > 0 else 0, alt=alt)
    dat(ws9, r, 7, row["W_curr"], alt=alt, al="center")
    datn(ws9, r, 8, row["W_curr"] / row["Total"] if row["Total"] > 0 else 0, alt=alt)
    net_bg = C_GREEN if row["Net"] > 0 else (C_RED if row["Net"] < 0 else None)
    dat(
        ws9,
        r,
        9,
        row["Net"],
        bold=True,
        bg=net_bg,
        color=C_DKGRN if row["Net"] > 0 else (C_DKRED if row["Net"] < 0 else None),
    )
    datn(ws9, r, 10, pct_change(row["W_curr"], row["W_prev"]), alt=alt, color_code=True)
    r += 1
act_df = pd.DataFrame(act_rows)
tot(ws9, r, 1, "GLOBAL TOTAL", left=True)
for c_ in [2, 3]:
    tot(ws9, r, c_, "")
if not act_df.empty and "Total" in act_df.columns:
    tot_listed = int(act_df["Total"].sum())
    tot_w_prev = int(act_df["W_prev"].sum())
    tot_w_curr = int(act_df["W_curr"].sum())
    tot_net = int(act_df["Net"].sum())
    tot(ws9, r, 4, tot_listed)
    tot(ws9, r, 5, tot_w_prev)
    tot(ws9, r, 6, tot_w_prev / tot_listed if tot_listed > 0 else 0, nf="0.0%")
    tot(ws9, r, 7, tot_w_curr)
    tot(ws9, r, 8, tot_w_curr / tot_listed if tot_listed > 0 else 0, nf="0.0%")
    tot(ws9, r, 9, tot_net)
    tot(ws9, r, 10, pct_change(tot_w_curr, tot_w_prev), nf="0.0%")
else:
    for c_ in range(4, 11):
        tot(ws9, r, c_, 0)

r += 2
# ── INSIGHT 9: TERRITORY PENETRATION & UPSIDE POTENTIAL ─
sect(ws9, r, 1, "💡 TERRITORY PENETRATION & REACTIVATION UPSIDE", 12)
r += 1
datl(
    ws9,
    r,
    1,
    "What is this? Shows what % of each territory's distributors are actually active and reactivation runway.",
    12,
)
datl(
    ws9,
    r,
    2,
    "Why it matters: Identify territories with high inactivity (opportunity to reactivate existing relationships).",
)
r += 2

penetration_df = calc_territory_penetration()
for c, h in enumerate(
    [
        "Territory",
        "Sales Rep",
        "Region",
        "Total Listed",
        "Active Now",
        "Penetration %",
        "Reactivation Opps",
    ],
    1,
):
    hdr2(ws9, r, c, h)
r += 1
for i, row in penetration_df.sort_values("Penetration", ascending=True).iterrows():
    alt = i % 2 == 1
    pen_color = (
        C_GREEN
        if row["Penetration"] > 70
        else (C_GOLD if row["Penetration"] > 50 else C_RED)
    )
    datl(ws9, r, 1, row["Territory"], alt=alt)
    datl(ws9, r, 2, row["Rep"], alt=alt, bold=True)
    datl(ws9, r, 3, row["Region"], alt=alt)
    dat(ws9, r, 4, row["Total_Listed"], alt=alt, al="center")
    dat(ws9, r, 5, row["Active"], alt=alt, al="center")
    datn(
        ws9,
        r,
        6,
        row["Penetration"] / 100 if row["Penetration"] > 0 else 0,
        alt=alt,
        bg=pen_color,
    )
    dat(ws9, r, 7, row["Reactivation_Opp"], alt=alt, al="center", bold=True)
    r += 1
r += 1

widths(
    ws9,
    {
        "A": 22,
        "B": 18,
        "C": 16,
        "D": 14,
        "E": 14,
        "F": 16,
        "G": 18,
        "H": 14,
        "I": 14,
        "J": 14,
    },
)

# SHEET 10: Coverage Analysis
ws10 = wb.create_sheet("10. Coverage Analysis")
freeze(ws10, "A3")
r = 1
sect(
    ws10,
    r,
    1,
    "TERRITORY COVERAGE EXPANSION/DECLINE  |  Based on active distributor count shift",
    13,
)
r += 1
for c, h in enumerate(
    [
        "Territory",
        "Sales Rep",
        "Region",
        "Prev Active Dist",
        "Curr Active Dist",
        "Net Change",
        "Coverage Trend",
        "Prev Window Volume",
        "Curr Window Volume",
        "Volume Change",
        "Volume Change %",
    ],
    1,
):
    hdr(ws10, r, c, h)
r += 1
for _, reprow in active_reps.sort_values(
    ["Region", "QTD_Total"], ascending=[True, False]
).iterrows():
    rname = reprow["Rep"]
    rdf = dealer_combined[dealer_combined["Rep"] == rname]
    w_prev = int(rdf["W_prev"].sum())
    w_curr = int(rdf["W_curr"].sum())
    net = w_curr - w_prev
    prev_vol = int(
        sum(
            rdf[f"Vol_{m}_{y}"].sum()
            for m, y in rolling_3_prev
            if f"Vol_{m}_{y}" in rdf.columns
        )
    )
    curr_vol = int(
        sum(
            rdf[f"Vol_{m}_{y}"].sum()
            for m, y in rolling_3
            if f"Vol_{m}_{y}" in rdf.columns
        )
    )
    vchg = curr_vol - prev_vol
    vpct = pct_change(curr_vol, prev_vol)
    trend = "EXPANDING" if net > 0 else ("DECLINING" if net < 0 else "STABLE")
    i = r - 2
    alt = i % 2 == 1
    trend_bg = (
        C_GREEN if trend == "EXPANDING" else (C_RED if trend == "DECLINING" else C_ALT)
    )
    datl(ws10, r, 1, reprow["Territory"], alt=alt)
    datl(ws10, r, 2, rname, alt=alt)
    datl(ws10, r, 3, reprow["Region"], alt=alt)
    dat(ws10, r, 4, w_prev, alt=alt, al="center")
    dat(ws10, r, 5, w_curr, alt=alt, al="center")
    net_bg = C_GREEN if net > 0 else (C_RED if net < 0 else None)
    dat(ws10, r, 6, net, bold=True, bg=net_bg)
    datl(ws10, r, 7, trend, bg=trend_bg, bold=True)
    dat(ws10, r, 8, prev_vol, alt=alt)
    dat(ws10, r, 9, curr_vol, alt=alt)
    dat(ws10, r, 10, vchg, bg=C_GREEN if vchg > 0 else (C_RED if vchg < 0 else None))
    datn(ws10, r, 11, vpct, alt=alt, color_code=True)
    r += 1
widths(
    ws10,
    {
        "A": 20,
        "B": 22,
        "C": 16,
        "D": 14,
        "E": 14,
        "F": 12,
        "G": 13,
        "H": 16,
        "I": 16,
        "J": 14,
        "K": 14,
    },
)

# SHEET 11: Sales Force Analysis
ws11 = wb.create_sheet("11. Sales Force Analysis")
freeze(ws11, "A3")
r = 1
median_qtd = active_reps["QTD_Total"].median()
sect(
    ws11,
    r,
    1,
    f"SALES FORCE ANALYSIS — High/Low Performers, Gaps, Anomalies  |  {QTD_LABEL}",
    14,
)
r += 1
for c, h in enumerate(
    [
        "Category",
        "Sales Rep",
        "Region",
        "Territory",
        "Tier",
        REPORT_LABEL,
        "QTD Total",
        "QTD Ach %",
        "QTD vs Baseline",
        "MoM %",
        "Assessment",
    ],
    1,
):
    hdr(ws11, r, c, h)
r += 1


def sf_assess(row, high):
    ach = row.get("QTD_Ach", np.nan)
    mom = row.get("MoM_Pct", np.nan)
    if high:
        if not np.isnan(ach) and ach >= 1.0 and (np.isnan(mom) or mom > 0):
            return "On target & growing — protect and push"
        if not np.isnan(ach) and ach >= 0.85:
            return "Strong performer — at or near target"
        return "High volume but below target — review SKU mix"
    else:
        if not np.isnan(ach) and ach < 0.5:
            return "Significant underperformance — urgent review needed"
        if not np.isnan(mom) and mom < -0.15:
            return "Declining trend — intervention required"
        return "Below median — coaching and support needed"


high_p = (
    active_reps[active_reps["QTD_Total"] >= median_qtd]
    .sort_values("QTD_Total", ascending=False)
    .reset_index(drop=True)
)
low_p = (
    active_reps[active_reps["QTD_Total"] < median_qtd]
    .sort_values("QTD_Total", ascending=False)
    .reset_index(drop=True)
)

for df_, label, bg_cat in [(high_p, "HIGH", C_GREEN), (low_p, "LOW", C_RED)]:
    for i, row in df_.iterrows():
        alt = i % 2 == 1
        tier_bg = {"HIGH": C_GREEN, "MID": C_GOLD, "LOW": C_ORANGE}.get(
            row.get("Tier", ""), C_WHITE
        )
        datl(ws11, r, 1, label, bg=bg_cat, bold=True)
        datl(ws11, r, 2, row["Rep"], alt=alt, bold=True)
        datl(ws11, r, 3, row["Region"], alt=alt)
        datl(ws11, r, 4, row["Territory"], alt=alt)
        datl(ws11, r, 5, row.get("Tier", ""), bg=tier_bg)
        dat(ws11, r, 6, int(row.get(CURRENT_KEY, 0)), alt=alt)
        dat(ws11, r, 7, int(row["QTD_Total"]), alt=alt, bold=True)
        datn(ws11, r, 8, row.get("QTD_Ach"), alt=alt, color_code=False)
        datn(ws11, r, 9, row.get("QTD_vs_Base"), alt=alt, color_code=True)
        datn(ws11, r, 10, row.get("MoM_Pct"), alt=alt, color_code=True)
        datl(ws11, r, 11, sf_assess(row, label == "HIGH"), alt=alt)
        r += 1

r += 1


# Anomalies (MoM swing > ±35%) with root-cause analysis
def analyze_anomaly_reasons(rep_name, prior_vol, curr_vol, mom_pct):
    """
    Analyzes the root cause of a sales rep's MoM anomaly (>35% change).
    Returns a list of reason strings explaining the variation.
    """
    reasons = []

    # Get this rep's distributors in both windows
    rep_dealers = dealer_combined[dealer_combined["Rep"] == rep_name].copy()

    if len(rep_dealers) > 0:
        # Prior window active distributors
        prior_active = set(rep_dealers[rep_dealers["W_prev"]]["Distributor"].unique())

        # Current window active distributors
        curr_active = set(rep_dealers[rep_dealers["W_curr"]]["Distributor"].unique())

        # Identify losses and gains
        lost_dealers = prior_active - curr_active
        gained_dealers = curr_active - prior_active

        # Analyze lost distributors
        if lost_dealers:
            lost_vol = 0
            lost_dist_details = []
            for dist in lost_dealers:
                dist_data = rep_dealers[rep_dealers["Distributor"] == dist]
                dist_prior_vol = dist_data["QTD_Vol"].sum()
                if dist_prior_vol > 0:
                    lost_vol += dist_prior_vol
                    lost_dist_details.append((dist, dist_prior_vol))

            # Sort by volume and take top loser
            lost_dist_details.sort(key=lambda x: x[1], reverse=True)
            if lost_dist_details:
                dist_name, dist_vol = lost_dist_details[0]
                pct_of_prior = (dist_vol / prior_vol * 100) if prior_vol > 0 else 0
                reasons.append(
                    f"Lost {dist_name} (-{int(dist_vol)} bottles, {pct_of_prior:.0f}%)"
                )

        # Analyze gained distributors
        if gained_dealers:
            gained_dist_details = []
            for dist in gained_dealers:
                dist_data = rep_dealers[rep_dealers["Distributor"] == dist]
                dist_curr_vol = dist_data["QTD_Vol"].sum()
                if dist_curr_vol > 0:
                    gained_dist_details.append((dist, dist_curr_vol))

            # Sort by volume and take top gainer
            gained_dist_details.sort(key=lambda x: x[1], reverse=True)
            if gained_dist_details:
                dist_name, dist_vol = gained_dist_details[0]
                pct_of_curr = (dist_vol / curr_vol * 100) if curr_vol > 0 else 0
                reasons.append(
                    f"Gained {dist_name} (+{int(dist_vol)} bottles, {pct_of_curr:.0f}%)"
                )

    # Analyze SKU changes for this rep
    rep_sku_data = sku_raw[sku_raw["Rep"] == rep_name].copy()

    if len(rep_sku_data) > 0:
        # Prior and current month SKU breakdown
        prior_sku_vol = (
            rep_sku_data[
                (rep_sku_data["Year"] == PRIOR_Y) & (rep_sku_data["Month"] == PRIOR_M)
            ]
            .groupby("SKU")["Volume"]
            .sum()
        )

        curr_sku_vol = (
            rep_sku_data[(rep_sku_data["Year"] == RY) & (rep_sku_data["Month"] == RM)]
            .groupby("SKU")["Volume"]
            .sum()
        )

        # Find major SKU changes
        all_skus = set(prior_sku_vol.index) | set(curr_sku_vol.index)
        sku_changes = []

        for sku in all_skus:
            prior_v = prior_sku_vol.get(sku, 0)
            curr_v = curr_sku_vol.get(sku, 0)
            if prior_v > 0 or curr_v > 0:
                change = curr_v - prior_v
                pct = (
                    ((curr_v - prior_v) / prior_v * 100)
                    if prior_v > 0
                    else (100 if curr_v > 0 else 0)
                )
                sku_changes.append((sku, change, pct, prior_v, curr_v))

        # Sort by absolute change magnitude
        sku_changes.sort(key=lambda x: abs(x[1]), reverse=True)

        # Add top SKU change if significant
        if sku_changes:
            sku, change, pct, prior_v, curr_v = sku_changes[0]
            if abs(change) >= 300 or abs(pct) >= 30:  # Meaningful threshold
                if change < 0:
                    reasons.append(
                        f"{sku} down {abs(pct):.0f}% (-{int(abs(change))} bottles)"
                    )
                else:
                    reasons.append(f"{sku} up {pct:.0f}% (+{int(change)} bottles)")

    return reasons


sect(
    ws11,
    r,
    1,
    f"ANOMALIES — MoM change exceeding ±35%  |  {PRIOR_LABEL} → {REPORT_LABEL}",
    14,
)
r += 1
for c, h in enumerate(
    [
        "Sales Rep",
        "Region",
        "Prior Month Vol",
        "Current Month Vol",
        "MoM %",
        "Type",
        "Root Cause Analysis",
    ],
    1,
):
    hdr2(ws11, r, c, h)
r += 1
anom_count = 0
for _, row in active_reps.iterrows():
    mom = row.get("MoM_Pct", np.nan)
    if not np.isnan(mom) and abs(mom) > 0.35 and row.get(PRIOR_KEY, 0) > 500:
        alt = anom_count % 2 == 1
        rep_name = row["Rep"]
        prior_vol = row.get(PRIOR_KEY, 0)
        curr_vol = row.get(CURRENT_KEY, 0)

        # Get root cause reasons
        reason_list = analyze_anomaly_reasons(rep_name, prior_vol, curr_vol, mom)

        # Build flag text
        if reason_list:
            severity = "⚠ Significant — " if abs(mom) > 0.6 else "• Notable — "
            flag_text = severity + " | ".join(reason_list)
        else:
            flag_text = (
                "⚠ Significant — review" if abs(mom) > 0.6 else "Notable variation"
            )

        datl(ws11, r, 1, rep_name, alt=alt)
        datl(ws11, r, 2, row["Region"], alt=alt)
        dat(ws11, r, 3, int(prior_vol), alt=alt)
        dat(ws11, r, 4, int(curr_vol), alt=alt)
        datn(ws11, r, 5, mom, alt=alt, color_code=True, bold=True)
        atype = "SPIKE ↑" if mom > 0 else "DROP ↓"
        datl(ws11, r, 6, atype, bg=C_GREEN if mom > 0 else C_RED, bold=True)
        datl(ws11, r, 7, flag_text, alt=alt)
        r += 1
        anom_count += 1
if anom_count == 0:
    for c_ in range(1, 8):
        datl(ws11, r, c_, "No anomalies detected in this period", alt=False)
    r += 1


r += 2
# ── INSIGHT 10: TERRITORY BENCHMARKING & PEER PERFORMANCE ──
sect(ws11, r, 1, "💡 REP BENCHMARKING — PEER PERFORMANCE COMPARISON", 11)
r += 1
datl(
    ws11,
    r,
    1,
    "What is this? Ranks reps on key efficiency metrics to identify best practices and underperformers.",
    11,
)
datl(
    ws11,
    r,
    2,
    "Why it matters: Enable peer learning. Which reps are maximizing distributor productivity? Which need support?",
)
r += 2

benchmark_df = calc_rep_efficiency()
for c, h in enumerate(
    [
        "Rank",
        "Sales Rep",
        "Region",
        "Efficiency Score",
        "Retention Rate",
        "Territory Utilization",
    ],
    1,
):
    hdr2(ws11, r, c, h)
r += 1
for i, row in benchmark_df.head(15).iterrows():
    alt = i % 2 == 1
    score_color = (
        C_GREEN
        if row["Efficiency_Score"] > 40
        else (C_GOLD if row["Efficiency_Score"] > 30 else C_RED)
    )
    dat(ws11, r, 1, i + 1, alt=alt, al="center")
    datl(ws11, r, 2, row["Rep"], alt=alt, bold=(i < 3), bg=C_GOLD if i == 0 else None)
    datl(ws11, r, 3, row["Region"], alt=alt)
    dat(ws11, r, 4, int(row["Efficiency_Score"]), alt=alt, bg=score_color, bold=True)
    datn(
        ws11,
        r,
        5,
        row["Retention_Rate"] / 100 if row["Retention_Rate"] > 0 else 0,
        alt=alt,
        color_code=True,
    )
    datn(ws11, r, 6, row["Utilization"] / 100 if row["Utilization"] > 0 else 0, alt=alt)
    r += 1
r += 1

widths(
    ws11,
    {
        "A": 10,
        "B": 22,
        "C": 16,
        "D": 20,
        "E": 18,
        "F": 20,
        "G": 60,
        "H": 13,
        "I": 13,
        "J": 13,
        "K": 35,
    },
)

# SHEET 12: SKU Insights
ws12 = wb.create_sheet("12. SKU Insights")
freeze(ws12, "A3")
r = 1
sect(
    ws12,
    r,
    1,
    f"SKU INSIGHTS — Fast/Slow Movers, Concentration, Regional Preferences  |  {QTD_LABEL}",
    12,
)
r += 1
for c, h in enumerate(
    ["SKU", "Speed", "QTD Volume", "% of Total", "Trend", "Category", "Strategy Note"],
    1,
):
    hdr(ws12, r, c, h)
r += 1

spd_notes = {
    "FAST": "Dominant — high POS, protect shelf. Sample only at new/churned outlets.",
    "MID": "Growing — sustain POS, moderate sampling. Monitor for volatility.",
    "SLOW": "Trial — minimal POS, maximum sampling. Push consumer activations.",
}

curr_sku_map = {
    row["SKU"]: row_data
    for sku_name, row_data in sku_summary.items()
    for row in [{"SKU": sku_name}]
}
# rebuild properly
for i, row in sku_global_qtd.iterrows():
    alt = i % 2 == 1
    spd = row["Speed"]
    sbg = spd_bg.get(spd, C_WHITE)
    sk = row["SKU"]
    sk_data = sku_summary.get(sk, {})
    curr_v = sk_data.get(f"{RM}_{RY}", 0)
    prior_v = sk_data.get(f"{PRIOR_M}_{PRIOR_Y}", 0)
    trend = pct_change(curr_v, prior_v)
    trend_lbl = (
        "↑↑ Growing"
        if trend and trend > 0.05
        else ("↓↓ Declining" if trend and trend < -0.05 else "→ Flat")
    )
    datl(ws12, r, 1, sk, alt=alt, bold=True)
    datl(ws12, r, 2, spd, bg=sbg, bold=True)
    dat(ws12, r, 3, int(row["QTD_Vol"]), alt=alt, bold=True)
    datn(ws12, r, 4, row["Pct"], alt=alt)
    trend_bg = (
        C_GREEN
        if trend and trend > 0.05
        else (C_RED if trend and trend < -0.05 else C_ALT)
    )
    datl(ws12, r, 5, trend_lbl, bg=trend_bg)
    datl(ws12, r, 6, spd + " MOVER", bg=sbg)
    datl(ws12, r, 7, spd_notes.get(spd, ""), alt=alt)
    r += 1
r += 2

# SKU concentration per rep
sect(ws12, r, 1, "SKU CONCENTRATION — Dependence on Top SKUs per Sales Rep", 12)
r += 1
for c, h in enumerate(
    [
        "Sales Rep",
        "Region",
        "Top SKU",
        "Top SKU QTD Vol",
        "Top SKU %",
        "2nd SKU",
        "2nd SKU %",
        "Top-2 Concentration",
        "Risk",
    ],
    1,
):
    hdr2(ws12, r, c, h)
r += 1
for _, reprow in active_reps.sort_values("Region").iterrows():
    rname = reprow["Rep"]
    rsku = (
        sku_qtd[sku_qtd["Rep"] == rname]
        .groupby("SKU")["QTD_Vol"]
        .sum()
        .sort_values(ascending=False)
        .reset_index()
    )
    rep_vol = rsku["QTD_Vol"].sum()
    if rep_vol == 0:
        continue
    t1 = rsku.iloc[0] if len(rsku) > 0 else None
    t2 = rsku.iloc[1] if len(rsku) > 1 else None
    conc = (
        (t1["QTD_Vol"] if t1 is not None else 0)
        + (t2["QTD_Vol"] if t2 is not None else 0)
    ) / rep_vol
    risk = "HIGH RISK" if conc > 0.9 else ("MODERATE" if conc > 0.75 else "LOW RISK")
    alt = r % 2 == 0
    datl(ws12, r, 1, rname, alt=alt, bold=True)
    datl(ws12, r, 2, reprow["Region"], alt=alt)
    datl(ws12, r, 3, t1["SKU"] if t1 is not None else "", alt=alt)
    dat(ws12, r, 4, int(t1["QTD_Vol"]) if t1 is not None else 0, alt=alt)
    datn(ws12, r, 5, t1["QTD_Vol"] / rep_vol if t1 is not None else 0, alt=alt)
    datl(ws12, r, 6, t2["SKU"] if t2 is not None else "", alt=alt)
    datn(ws12, r, 7, t2["QTD_Vol"] / rep_vol if t2 is not None else 0, alt=alt)
    risk_bg = (
        C_RED if risk == "HIGH RISK" else (C_ORANGE if risk == "MODERATE" else C_GREEN)
    )
    datn(ws12, r, 8, conc, alt=alt, bold=True)
    datl(ws12, r, 9, risk, bg=risk_bg, bold=True)
    r += 1

widths(
    ws12,
    {
        "A": 20,
        "B": 16,
        "C": 20,
        "D": 14,
        "E": 12,
        "F": 20,
        "G": 12,
        "H": 18,
        "I": 12,
        "J": 14,
    },
)

# SHEET 13: Growth Diagnostics
ws13 = wb.create_sheet("13. Growth Diagnostics")
freeze(ws13, "A3")
r = 1
sect(
    ws13,
    r,
    1,
    f"GROWTH DIAGNOSTICS — Where Growth Is Coming From and Where Decline Is Happening  |  {QTD_LABEL}",
    14,
)
r += 1

# By rep
for c, h in enumerate(
    [
        "Sales Rep",
        "Region",
        BASELINE_LABEL,
        "QTD Actual",
        "QTD vs Baseline",
        "MoM Trend",
        "Q Trend",
        "Growth Source / Decline Cause",
    ],
    1,
):
    hdr(ws13, r, c, h)
r += 1

for i, (_, row) in enumerate(
    active_reps.sort_values("QTD_vs_Base", ascending=False).iterrows()
):
    alt = i % 2 == 1
    avd = row.get("QTD_vs_Base", np.nan)
    mom = row.get("MoM_Pct", np.nan)
    mom_lbl = (
        "↑"
        if not np.isnan(mom) and mom > 0.03
        else ("↓" if not np.isnan(mom) and mom < -0.03 else "→")
    )
    qtd_trend = (
        "Growing ↑"
        if not np.isnan(avd) and avd > 0.10
        else (
            "Declining ↓"
            if not np.isnan(avd) and avd < -0.10
            else "In line with baseline"
        )
    )
    if not np.isnan(avd):
        diag = (
            f"Above baseline by {avd:.0%} — strong QTD momentum"
            if avd > 0.15
            else (
                f"Below baseline by {abs(avd):.0%} — recovery needed"
                if avd < -0.15
                else "Broadly on baseline — steady"
            )
        )
    else:
        diag = "Insufficient data"
    datl(ws13, r, 1, row["Rep"], alt=alt, bold=True)
    datl(ws13, r, 2, row["Region"], alt=alt)
    dat(ws13, r, 3, int(row.get(BASE_KEY, 0)), alt=alt)
    dat(ws13, r, 4, int(row["QTD_Total"]), alt=alt, bold=True)
    datn(ws13, r, 5, avd, alt=alt, color_code=True, bold=True)
    trend_bg = C_GREEN if mom_lbl == "↑" else (C_RED if mom_lbl == "↓" else C_ALT)
    datl(ws13, r, 6, mom_lbl, bg=trend_bg, bold=True)
    qtd_bg = (
        C_GREEN
        if "Growing" in qtd_trend
        else (C_RED if "Declining" in qtd_trend else C_ALT)
    )
    datl(ws13, r, 7, qtd_trend, bg=qtd_bg)
    datl(ws13, r, 8, diag, alt=alt)
    r += 1
r += 2

# By SKU
sect(ws13, r, 1, "GROWTH BY SKU — QTD Trajectory vs Baseline", 14)
r += 1
for c, h in enumerate(
    [
        "SKU",
        "Speed",
        "Baseline Vol",
        "QTD Vol",
        "vs Baseline",
        "MoM Trend",
        "Diagnosis",
    ],
    1,
):
    hdr2(ws13, r, c, h)
r += 1
for _, row in sku_global_qtd.sort_values("QTD_Vol", ascending=False).iterrows():
    sk = row["SKU"]
    spd = row["Speed"]
    sk_data = sku_summary.get(sk, {})
    base_v = sk_data.get(f"{BASELINE_M}_{BASELINE_Y}", 0)
    curr_v = sk_data.get(f"{RM}_{RY}", 0)
    prior_v = sk_data.get(f"{PRIOR_M}_{PRIOR_Y}", 0)
    vs_base = pct_change(row["QTD_Vol"], base_v * len(QTD_MONTHS))
    mom_t = pct_change(curr_v, prior_v)
    if vs_base is not None and not np.isnan(vs_base):
        diag = (
            "Core driver — protect & scale"
            if vs_base > 0.1 and spd == "FAST"
            else (
                "Growing above baseline — momentum building"
                if vs_base > 0.05
                else (
                    "Rescue needed — heavy sampling required"
                    if vs_base < -0.1 and spd == "SLOW"
                    else (
                        "Declining — review activation plan"
                        if vs_base < -0.05
                        else "Stable — maintain current approach"
                    )
                )
            )
        )
    else:
        diag = "Insufficient prior data"
    alt = r % 2 == 0
    datl(ws13, r, 1, sk, alt=alt, bold=True)
    datl(ws13, r, 2, spd, bg=spd_bg.get(spd, C_WHITE), bold=True)
    dat(ws13, r, 3, int(base_v), alt=alt)
    dat(ws13, r, 4, int(row["QTD_Vol"]), alt=alt, bold=True)
    datn(ws13, r, 5, vs_base, alt=alt, color_code=True, bold=True)
    mom_bg = (
        C_GREEN
        if mom_t and mom_t > 0.03
        else (C_RED if mom_t and mom_t < -0.03 else C_ALT)
    )
    datl(
        ws13,
        r,
        6,
        "↑" if mom_t and mom_t > 0.03 else ("↓" if mom_t and mom_t < -0.03 else "→"),
        bg=mom_bg,
        bold=True,
    )
    datl(ws13, r, 7, diag, alt=alt)
    r += 1

widths(
    ws13,
    {"A": 22, "B": 16, "C": 16, "D": 14, "E": 14, "F": 12, "G": 13, "H": 40, "I": 40},
)

# ────────────────────────────────────────────────────────────
# SHEET 14 (CONDITIONAL): QUARTER CLOSE — full QvQ comparison
# Only generated when running the last month of a quarter
# ────────────────────────────────────────────────────────────
if IS_QUARTER_END:
    ws14 = wb.create_sheet("14. Quarter Close")
    freeze(ws14, "A3")
    r = 1

    # Prior quarter months
    prior_q_num = RQ - 1 if RQ > 1 else 4
    prior_q_year = RY if RQ > 1 else RY - 1
    pq_months = quarter_months(prior_q_num)
    pq_label = f"Q{prior_q_num} {prior_q_year}"
    pq_cols = [f"A_{m}_{prior_q_year}" for m in pq_months]

    sect(
        ws14,
        r,
        1,
        f"QUARTER CLOSE — {QUARTER_LABEL} vs {pq_label}  |  Full Quarter-on-Quarter Comparison",
        14,
    )
    r += 1

    # QvQ rep summary
    for c, h in enumerate(
        [
            "Rank",
            "Sales Rep",
            "Region",
            "Territory",
            f"{pq_label} Total",
            f"{QUARTER_LABEL} Total",
            "QvQ Change",
            "QvQ %",
            f"{QUARTER_LABEL} Ach %",
            "Assessment",
        ],
        1,
    ):
        hdr(ws14, r, c, h)
    r += 1

    # Get prior quarter totals from rep_raw
    pq_totals = (
        rep_raw[(rep_raw["Year"] == prior_q_year) & (rep_raw["Month"].isin(pq_months))]
        .groupby("Rep")["Actual"]
        .sum()
        .reset_index()
        .rename(columns={"Actual": "PQ_Total"})
    )

    qvq_df = active_reps[["Rep", "Region", "Territory", "QTD_Total", "QTD_Ach"]].merge(
        pq_totals, on="Rep", how="left"
    )
    qvq_df["PQ_Total"] = qvq_df["PQ_Total"].fillna(0)
    qvq_df["QvQ_Chg"] = qvq_df["QTD_Total"] - qvq_df["PQ_Total"]
    qvq_df["QvQ_Pct"] = qvq_df.apply(
        lambda x: pct_change(x["QTD_Total"], x["PQ_Total"]), axis=1
    )
    qvq_df = qvq_df.sort_values("QTD_Total", ascending=False).reset_index(drop=True)

    for i, row in qvq_df.iterrows():
        alt = i % 2 == 1
        bg = C_GOLD if i == 0 else None
        chg = int(row["QvQ_Chg"])
        chg_bg = C_GREEN if chg > 0 else (C_RED if chg < 0 else None)
        assess = (
            "Strong QvQ growth"
            if not pd.isna(row["QvQ_Pct"]) and row["QvQ_Pct"] > 0.10
            else (
                "QvQ decline — needs review"
                if not pd.isna(row["QvQ_Pct"]) and row["QvQ_Pct"] < -0.10
                else "Broadly flat vs prior quarter"
            )
        )
        dat(ws14, r, 1, i + 1, alt=alt, al="center", bg=bg)
        datl(ws14, r, 2, row["Rep"], alt=alt, bold=(i == 0), bg=bg)
        datl(ws14, r, 3, row["Region"], alt=alt, bg=bg)
        datl(ws14, r, 4, row["Territory"], alt=alt, bg=bg)
        dat(ws14, r, 5, int(row["PQ_Total"]), alt=alt, bg=bg)
        dat(ws14, r, 6, int(row["QTD_Total"]), alt=alt, bold=True, bg=bg)
        dat(
            ws14,
            r,
            7,
            chg,
            alt=alt,
            bg=chg_bg,
            color=C_DKGRN if chg > 0 else (C_DKRED if chg < 0 else None),
        )
        datn(ws14, r, 8, row["QvQ_Pct"], alt=alt, color_code=True, bold=True)
        datn(ws14, r, 9, row.get("QTD_Ach"), alt=alt, color_code=False)
        datl(ws14, r, 10, assess, alt=alt)
        r += 1

    tot_pq = float(qvq_df["PQ_Total"].sum())
    tot_qtd = float(qvq_df["QTD_Total"].sum())
    tot_qvq_chg = int(tot_qtd - tot_pq)
    tot_qvq_pct = pct_change(tot_qtd, tot_pq)
    g_target = float(active_reps.get("QTD_Target", pd.Series([0])).sum())
    tot_qtd_ach = tot_qtd / g_target if g_target > 0 else np.nan
    tot_assess = (
        "Strong QvQ growth"
        if not pd.isna(tot_qvq_pct) and tot_qvq_pct > 0.10
        else (
            "QvQ decline — needs review"
            if not pd.isna(tot_qvq_pct) and tot_qvq_pct < -0.10
            else "Broadly flat vs prior quarter"
        )
    )

    tot(ws14, r, 1, "")
    tot(ws14, r, 2, "GLOBAL TOTAL", left=True)
    for c_ in [3, 4]:
        tot(ws14, r, c_, "")
    tot(ws14, r, 5, int(tot_pq))
    tot(ws14, r, 6, int(tot_qtd))
    tot(ws14, r, 7, tot_qvq_chg)
    tot(ws14, r, 8, tot_qvq_pct if pd.notna(tot_qvq_pct) else "—", nf="0.0%" if pd.notna(tot_qvq_pct) else None)
    tot(ws14, r, 9, tot_qtd_ach if pd.notna(tot_qtd_ach) else "—", nf="0.0%" if pd.notna(tot_qtd_ach) else None)
    tot(ws14, r, 10, tot_assess, left=True)
    r += 2

    # QvQ SKU summary
    sect(ws14, r, 1, f"SKU QvQ — {QUARTER_LABEL} vs {pq_label}", 14)
    r += 1
    for c, h in enumerate(
        [
            "SKU",
            "Speed",
            f"{pq_label} Total",
            f"{QUARTER_LABEL} Total",
            "QvQ Change",
            "QvQ %",
        ],
        1,
    ):
        hdr2(ws14, r, c, h)
    r += 1

    pq_sku = (
        sku_raw[(sku_raw["Year"] == prior_q_year) & (sku_raw["Month"].isin(pq_months))]
        .groupby("SKU")["Volume"]
        .sum()
        .reset_index()
        .rename(columns={"Volume": "PQ_Vol"})
    )
    sku_qvq = sku_global_qtd[["SKU", "QTD_Vol", "Speed"]].merge(
        pq_sku, on="SKU", how="left"
    )
    sku_qvq["PQ_Vol"] = sku_qvq["PQ_Vol"].fillna(0)
    sku_qvq["QvQ_Chg"] = sku_qvq["QTD_Vol"] - sku_qvq["PQ_Vol"]
    sku_qvq["QvQ_Pct"] = sku_qvq.apply(
        lambda x: pct_change(x["QTD_Vol"], x["PQ_Vol"]), axis=1
    )
    sku_qvq = sku_qvq.sort_values("QTD_Vol", ascending=False).reset_index(drop=True)

    for i, row in sku_qvq.iterrows():
        alt = i % 2 == 1
        sbg = spd_bg.get(row["Speed"], C_WHITE)
        chg = int(row["QvQ_Chg"])
        datl(ws14, r, 1, row["SKU"], alt=alt, bold=True)
        datl(ws14, r, 2, row["Speed"], bg=sbg, bold=True)
        dat(ws14, r, 3, int(row["PQ_Vol"]), alt=alt)
        dat(ws14, r, 4, int(row["QTD_Vol"]), alt=alt, bold=True)
        dat(
            ws14,
            r,
            5,
            chg,
            bg=C_GREEN if chg > 0 else (C_RED if chg < 0 else None),
            color=C_DKGRN if chg > 0 else (C_DKRED if chg < 0 else None),
        )
        datn(ws14, r, 6, row["QvQ_Pct"], alt=alt, color_code=True, bold=True)
        r += 1

    widths(
        ws14,
        {
            "A": 6,
            "B": 22,
            "C": 18,
            "D": 20,
            "E": 16,
            "F": 16,
            "G": 16,
            "H": 14,
            "I": 14,
            "J": 35,
        },
    )
    print(f"  ✓ Quarter Close sheet generated ({QUARTER_LABEL} vs {pq_label})")

    # ────────────────────────────────────────────────────────────
    # SHEET 15: QUARTERLY APPRAISAL
    # ────────────────────────────────────────────────────────────
    # Sales KPI evaluation & Distributor Onboarding metrics
    # Only generated at quarter-end

    ws15 = wb.create_sheet("15. Quarterly Appraisal")
    freeze(ws15, "A3")
    r = 1

    sect(
        ws15,
        r,
        1,
        f"QUARTERLY APPRAISAL — {QUARTER_LABEL}  |  Sales KPI & Distributor Onboarding Metrics",
        16,
    )
    r += 1

    # Helper: Map achievement % to points and rating
    def calc_kpi_points_rating(achievement_pct):
        """Maps QTD achievement % to points (0-32.5) and rating label"""
        if pd.isna(achievement_pct) or achievement_pct is None:
            return 0.0, "Unsatisfactory"

        if achievement_pct >= 1.00:  # 100%+
            return 32.5, "Exceeds"
        elif achievement_pct >= 0.90:  # 90-99%
            return 28.0, "Meets Expectations"
        elif achievement_pct >= 0.80:  # 80-89%
            return 24.0, "Meets Expectations - Monitor"
        elif achievement_pct >= 0.70:  # 70-79%
            return 18.0, "Below Expectations"
        elif achievement_pct >= 0.60:  # 60-69%
            return 17.9, "Unsatisfactory"
        else:  # Below 60%
            return 0.0, "Unsatisfactory"

    def calc_collection_points_rating(collection_rate):
        """Maps collection rate % to points (0-32.5) and rating label"""
        if pd.isna(collection_rate) or collection_rate is None:
            return 0.0, "Unsatisfactory"

        if collection_rate >= 1.00:  # 100%+
            return 32.5, "Exceeds"
        elif collection_rate >= 0.90:  # 90-99%
            return 28.0, "Meets Expectations"
        elif collection_rate >= 0.80:  # 80-89%
            return 24.0, "Meets Expectations - Monitor"
        elif collection_rate >= 0.70:  # 70-79%
            return 18.0, "Below Expectations"
        elif collection_rate >= 0.50:  # 50-69%
            return 17.9, "Unsatisfactory"
        else:  # Below 50%
            return 0.0, "Unsatisfactory"

    def normalize_lookup_key(value):
        return " ".join(str(value).strip().split()).lower()

    collection_lookup = {}
    if len(collections_raw) > 0 and "collections_qtd_rep" in globals():
        for _, row in collections_qtd_rep.iterrows():
            collection_rate = row.get("Collection_Rate", np.nan)
            collection_lookup[
                (
                    normalize_lookup_key(row["Region"]),
                    normalize_lookup_key(row["Territory"]),
                    normalize_lookup_key(row["Rep"]),
                )
            ] = collection_rate
            collection_lookup[normalize_lookup_key(row["Rep"])] = collection_rate

    def calc_outlet_points_rating(growth_pct):
        """Maps outlet growth % to points (0-15) and rating label"""
        if pd.isna(growth_pct) or growth_pct == np.inf:
            # Infinite growth treated as exceptional
            return 15, "Outstanding"

        if growth_pct >= 0.08:  # 8% or above
            return 15, "Outstanding"
        elif growth_pct >= 0.05:  # 5-7.9%
            return 10, "Exceeds"
        elif growth_pct >= 0.03:  # 3-4.9%
            return 8, "Meets Expectations"
        elif growth_pct >= 0.01:  # 1-2.9%
            return 5, "Meets Expectations"
        elif growth_pct >= 0.00:  # 0-0.9% (flat)
            return 4, "Below Expectations"
        else:  # Negative growth (net churn)
            return 0, "Unsatisfactory"

    # Build appraisal data
    appraisal_rows = []

    for _, rep_row in active_reps.sort_values(
        ["Region", "QTD_Total"], ascending=[True, False]
    ).iterrows():
        rep_name = rep_row["Rep"]
        region = rep_row["Region"]
        territory = rep_row["Territory"]

        # Sales KPI metrics
        qtd_actual = int(rep_row["QTD_Total"])
        qtd_target = int(rep_row.get("QTD_Target", 0))
        achievement_pct = rep_row.get("QTD_Ach", np.nan)

        # KPI points and rating
        kpi_points, kpi_rating = calc_kpi_points_rating(achievement_pct)

        # Collections rate metrics
        collection_rate = collection_lookup.get(
            (
                normalize_lookup_key(region),
                normalize_lookup_key(territory),
                normalize_lookup_key(rep_name),
            ),
            collection_lookup.get(normalize_lookup_key(rep_name), np.nan),
        )
        collection_points, collection_rating = calc_collection_points_rating(
            collection_rate
        )

        # Distributor metrics
        rep_dealers = dealer_combined[dealer_combined["Rep"] == rep_name]

        # Current window active distributors (W_curr)
        curr_active = int(rep_dealers["W_curr"].sum())

        # Prior window active distributors (W_prev) = baseline for this rep
        prior_active = int(rep_dealers["W_prev"].sum())

        # Calculate outlet growth %
        # = (Curr Q Active Outlets - Prior Q Active Outlets) / Prior Q Active Outlets × 100
        if prior_active > 0:
            outlet_growth_pct = (curr_active - prior_active) / prior_active
        else:
            # If no prior active outlets, any current activity is infinite growth
            outlet_growth_pct = np.inf if curr_active > 0 else 0

        outlet_points, outlet_rating = calc_outlet_points_rating(outlet_growth_pct)

        appraisal_rows.append(
            {
                "Rep": rep_name,
                "Region": region,
                "Territory": territory,
                "QTD_Actual": qtd_actual,
                "QTD_Target": qtd_target,
                "Achievement_Pct": achievement_pct,
                "KPI_Points": kpi_points,
                "KPI_Rating": kpi_rating,
                "Collection_Rate": collection_rate,
                "Collection_Points": collection_points,
                "Collection_Rating": collection_rating,
                "Prior_Q_Active": prior_active,
                "Curr_Q_Active": curr_active,
                "Outlet_Growth_Pct": outlet_growth_pct,
                "Outlet_Points": outlet_points,
                "Outlet_Rating": outlet_rating,
            }
        )

    appraisal_df = pd.DataFrame(appraisal_rows)

    # Write header row
    for c, h in enumerate(
        [
            "Sales Rep",
            "Region",
            "Territory",
            "QTD Sales",
            "Target",
            "Achievement %",
            "KPI Points (of 32.5)",
            "Rating",
            "Collection Rate %",
            "Collection Points (of 32.5)",
            "Collection Rating",
            "Prior Q Active Outlets",
            "Curr Q Active Outlets",
            "Outlet Growth %",
            "Outlet Growth Points (of 15)",
            "Outlet Growth Rating",
        ],
        1,
    ):
        hdr(ws15, r, c, h)
    r += 1

    # Write rep-level data
    for i, row in appraisal_df.iterrows():
        alt = i % 2 == 1

        # KPI rating color coding
        kpi_rating_bg = {
            "Exceeds": C_GREEN,
            "Meets Expectations": C_GOLD,
            "Meets Expectations - Monitor": C_GOLD,
            "Below Expectations": C_ORANGE,
            "Unsatisfactory": C_RED,
        }.get(row["KPI_Rating"], C_WHITE)

        collection_rating_bg = {
            "Exceeds": C_GREEN,
            "Meets Expectations": C_GOLD,
            "Meets Expectations - Monitor": C_GOLD,
            "Below Expectations": C_ORANGE,
            "Unsatisfactory": C_RED,
        }.get(row["Collection_Rating"], C_WHITE)

        # Outlet growth rating color coding
        outlet_rating_bg = {
            "Outstanding": C_GREEN,
            "Exceeds": C_GREEN,
            "Meets Expectations": C_GOLD,
            "Below Expectations": C_ORANGE,
            "Unsatisfactory": C_RED,
        }.get(row["Outlet_Rating"], C_WHITE)

        datl(ws15, r, 1, row["Rep"], alt=alt, bold=True)
        datl(ws15, r, 2, row["Region"], alt=alt)
        datl(ws15, r, 3, row["Territory"], alt=alt)
        dat(ws15, r, 4, row["QTD_Actual"], alt=alt, bold=True)
        dat(ws15, r, 5, row["QTD_Target"], alt=alt)
        datn(ws15, r, 6, row["Achievement_Pct"], alt=alt, color_code=False)
        dat(
            ws15,
            r,
            7,
            row["KPI_Points"],
            alt=alt,
            bold=True,
            bg=kpi_rating_bg,
            color=("FFFFFF" if row["KPI_Points"] in [0, 32.5] else None),
            nf="0.0",
        )
        datl(ws15, r, 8, row["KPI_Rating"], bg=kpi_rating_bg, bold=True)
        datn(ws15, r, 9, row["Collection_Rate"], alt=alt, color_code=False)
        dat(
            ws15,
            r,
            10,
            row["Collection_Points"],
            alt=alt,
            bold=True,
            bg=collection_rating_bg,
            color=("FFFFFF" if row["Collection_Points"] in [0, 32.5] else None),
            nf="0.0",
        )
        datl(ws15, r, 11, row["Collection_Rating"], bg=collection_rating_bg, bold=True)
        dat(ws15, r, 12, row["Prior_Q_Active"], alt=alt, al="center")
        dat(ws15, r, 13, row["Curr_Q_Active"], alt=alt, al="center")
        datn(ws15, r, 14, row["Outlet_Growth_Pct"], alt=alt, color_code=True, bold=True)
        dat(
            ws15,
            r,
            15,
            row["Outlet_Points"],
            alt=alt,
            bold=True,
            bg=outlet_rating_bg,
            color=("FFFFFF" if row["Outlet_Points"] in [0, 15] else None),
        )
        datl(ws15, r, 16, row["Outlet_Rating"], bg=outlet_rating_bg, bold=True)
        r += 1

    g_tot_actual = float(appraisal_df["QTD_Actual"].sum())
    g_tot_target = float(appraisal_df["QTD_Target"].sum())
    g_ach_pct = g_tot_actual / g_tot_target if g_tot_target > 0 else np.nan
    g_kpi_points, g_kpi_rating = calc_kpi_points_rating(g_ach_pct)

    # Weighted collection rate based on actual sales
    sales_with_coll = appraisal_df[appraisal_df["Collection_Rate"].notna()]
    if len(sales_with_coll) > 0 and sales_with_coll["QTD_Actual"].sum() > 0:
        g_coll_rate = (
            sales_with_coll["Collection_Rate"] * sales_with_coll["QTD_Actual"]
        ).sum() / sales_with_coll["QTD_Actual"].sum()
    else:
        g_coll_rate = appraisal_df["Collection_Rate"].mean()
    g_coll_points, g_coll_rating = calc_collection_points_rating(g_coll_rate)

    g_prior_outlets = int(appraisal_df["Prior_Q_Active"].sum())
    g_curr_outlets = int(appraisal_df["Curr_Q_Active"].sum())
    g_outlet_growth_pct = (
        (g_curr_outlets - g_prior_outlets) / g_prior_outlets
        if g_prior_outlets > 0
        else (1.0 if g_curr_outlets > 0 else 0.0)
    )
    g_outlet_points, g_outlet_rating = calc_outlet_points_rating(g_outlet_growth_pct)

    # Totals row
    tot(ws15, r, 1, "GLOBAL TOTAL", left=True)
    for c_ in [2, 3]:
        tot(ws15, r, c_, "")
    tot(ws15, r, 4, int(g_tot_actual))
    tot(ws15, r, 5, int(g_tot_target))
    tot(ws15, r, 6, g_ach_pct if pd.notna(g_ach_pct) else "—", nf="0.0%" if pd.notna(g_ach_pct) else None)
    tot(ws15, r, 7, g_kpi_points, nf="0.0")
    tot(ws15, r, 8, g_kpi_rating, left=True)
    tot(ws15, r, 9, g_coll_rate if pd.notna(g_coll_rate) else "—", nf="0.0%" if pd.notna(g_coll_rate) else None)
    tot(ws15, r, 10, g_coll_points, nf="0.0")
    tot(ws15, r, 11, g_coll_rating, left=True)
    tot(ws15, r, 12, g_prior_outlets)
    tot(ws15, r, 13, g_curr_outlets)
    tot(ws15, r, 14, g_outlet_growth_pct, nf="0.0%")
    tot(ws15, r, 15, g_outlet_points)
    tot(ws15, r, 16, g_outlet_rating, left=True)
    r += 2

    # Regional summary
    for region in REGIONS:
        rdf = appraisal_df[appraisal_df["Region"] == region]
        if len(rdf) == 0:
            continue

        sect(ws15, r, 1, f"REGION: {region.upper()}", 16)
        r += 1

        for c, h in enumerate(
            [
                "Territory",
                "Sales Rep",
                "QTD Sales",
                "Achievement %",
                "KPI Points",
                "Rating",
                "Collection Rate %",
                "Collection Points",
                "Collection Rating",
                "Outlet Growth %",
                "Outlet Points",
            ],
            1,
        ):
            hdr2(ws15, r, c, h)
        r += 1

        for i, (_, row) in enumerate(rdf.iterrows()):
            alt = i % 2 == 1
            kpi_rating_bg = {
                "Exceeds": C_GREEN,
                "Meets Expectations": C_GOLD,
                "Meets Expectations - Monitor": C_GOLD,
                "Below Expectations": C_ORANGE,
                "Unsatisfactory": C_RED,
            }.get(row["KPI_Rating"], C_WHITE)
            collection_rating_bg = {
                "Exceeds": C_GREEN,
                "Meets Expectations": C_GOLD,
                "Meets Expectations - Monitor": C_GOLD,
                "Below Expectations": C_ORANGE,
                "Unsatisfactory": C_RED,
            }.get(row["Collection_Rating"], C_WHITE)
            outlet_rating_bg = {
                "Outstanding": C_GREEN,
                "Exceeds": C_GREEN,
                "Meets Expectations": C_GOLD,
                "Below Expectations": C_ORANGE,
                "Unsatisfactory": C_RED,
            }.get(row["Outlet_Rating"], C_WHITE)

            datl(ws15, r, 1, row["Territory"], alt=alt)
            datl(ws15, r, 2, row["Rep"], alt=alt, bold=True)
            dat(ws15, r, 3, row["QTD_Actual"], alt=alt)
            datn(ws15, r, 4, row["Achievement_Pct"], alt=alt)
            dat(ws15, r, 5, row["KPI_Points"], alt=alt, bold=True, bg=kpi_rating_bg)
            datl(ws15, r, 6, row["KPI_Rating"], bg=kpi_rating_bg)
            datn(ws15, r, 7, row["Collection_Rate"], alt=alt)
            dat(
                ws15,
                r,
                8,
                row["Collection_Points"],
                alt=alt,
                bold=True,
                bg=collection_rating_bg,
            )
            datl(ws15, r, 9, row["Collection_Rating"], bg=collection_rating_bg)
            datn(
                ws15,
                r,
                10,
                row["Outlet_Growth_Pct"],
                alt=alt,
                color_code=True,
                bold=True,
            )
            dat(
                ws15,
                r,
                11,
                row["Outlet_Points"],
                alt=alt,
                bold=True,
                bg=outlet_rating_bg,
                color=("FFFFFF" if row["Outlet_Points"] in [0, 15] else None),
            )
            r += 1

        r_actual = float(rdf["QTD_Actual"].sum())
        r_target = float(rdf["QTD_Target"].sum())
        r_ach_pct = r_actual / r_target if r_target > 0 else np.nan
        r_kpi_points, r_kpi_rating = calc_kpi_points_rating(r_ach_pct)

        r_sales_with_coll = rdf[rdf["Collection_Rate"].notna()]
        if len(r_sales_with_coll) > 0 and r_sales_with_coll["QTD_Actual"].sum() > 0:
            r_coll_rate = (
                r_sales_with_coll["Collection_Rate"] * r_sales_with_coll["QTD_Actual"]
            ).sum() / r_sales_with_coll["QTD_Actual"].sum()
        else:
            r_coll_rate = rdf["Collection_Rate"].mean()
        r_coll_points, r_coll_rating = calc_collection_points_rating(r_coll_rate)

        r_prior_outlets = int(rdf["Prior_Q_Active"].sum())
        r_curr_outlets = int(rdf["Curr_Q_Active"].sum())
        r_outlet_growth_pct = (
            (r_curr_outlets - r_prior_outlets) / r_prior_outlets
            if r_prior_outlets > 0
            else (1.0 if r_curr_outlets > 0 else 0.0)
        )
        r_outlet_points, r_outlet_rating = calc_outlet_points_rating(r_outlet_growth_pct)

        tot(ws15, r, 1, f"{region} Total", left=True)
        tot(ws15, r, 2, "")
        tot(ws15, r, 3, int(r_actual))
        tot(ws15, r, 4, r_ach_pct if pd.notna(r_ach_pct) else "—", nf="0.0%" if pd.notna(r_ach_pct) else None)
        tot(ws15, r, 5, r_kpi_points, nf="0.0")
        tot(ws15, r, 6, r_kpi_rating, left=True)
        tot(ws15, r, 7, r_coll_rate if pd.notna(r_coll_rate) else "—", nf="0.0%" if pd.notna(r_coll_rate) else None)
        tot(ws15, r, 8, r_coll_points, nf="0.0")
        tot(ws15, r, 9, r_coll_rating, left=True)
        tot(ws15, r, 10, r_outlet_growth_pct, nf="0.0%")
        tot(ws15, r, 11, r_outlet_points)
        r += 2

    r += 1
    # Legend / Notes - Sales KPI
    sect(ws15, r, 1, "SALES KPI RATING SCALE & POINT ALLOCATION (of 32.5)", 16)
    r += 1
    for c, h in enumerate(
        [
            "Achievement %",
            "Points",
            "Rating",
            "Interpretation",
        ],
        1,
    ):
        hdr2(ws15, r, c, h)
    r += 1

    kpi_scale_def = [
        ("100% and above", 32.5, "Exceeds", "Exceptional performance, target exceeded"),
        ("90% – 99%", 28.0, "Meets Expectations", "Strong performance, above target"),
        (
            "80% – 89%",
            24.0,
            "Meets Expectations - Monitor",
            "Meets target but requires monitoring",
        ),
        ("70% – 79%", 18.0, "Below Expectations", "Below target, improvement needed"),
        ("60% – 69%", 17.9, "Unsatisfactory", "Significantly below target"),
        ("Below 60%", 0.0, "Unsatisfactory", "Far below target, intervention required"),
    ]

    for scale_row in kpi_scale_def:
        alt = False
        dat(ws15, r, 1, scale_row[0], alt=alt, al="center")
        dat(ws15, r, 2, scale_row[1], alt=alt, al="center", bold=True)
        rating_bg = {
            "Exceeds": C_GREEN,
            "Meets Expectations": C_GOLD,
            "Meets Expectations - Monitor": C_GOLD,
            "Below Expectations": C_ORANGE,
            "Unsatisfactory": C_RED,
        }.get(scale_row[2], C_WHITE)
        datl(ws15, r, 3, scale_row[2], bg=rating_bg, bold=True)
        datl(ws15, r, 4, scale_row[3], alt=alt)
        r += 1

    r += 1
    # Legend - Collections Rate
    sect(ws15, r, 1, "COLLECTIONS RATE RATING SCALE & POINT ALLOCATION (of 32.5)", 16)
    r += 1
    for c, h in enumerate(
        [
            "Collection Rate (CR) vs Target",
            "Points",
            "Rating",
            "Interpretation",
        ],
        1,
    ):
        hdr2(ws15, r, c, h)
    r += 1

    collection_scale_def = [
        ("100% and above", 32.5, "Exceeds", "Exceptional collection performance"),
        ("90% – 99%", 28.0, "Meets Expectations", "Strong collection discipline"),
        (
            "80% – 89%",
            24.0,
            "Meets Expectations - Monitor",
            "Meets target but requires monitoring",
        ),
        ("70% – 79%", 18.0, "Below Expectations", "Below target, improvement needed"),
        ("50% – 69%", 17.9, "Unsatisfactory", "Significantly below target"),
        ("Below 50%", 0.0, "Unsatisfactory", "Poor collection performance"),
    ]

    for scale_row in collection_scale_def:
        alt = False
        dat(ws15, r, 1, scale_row[0], alt=alt, al="center")
        dat(ws15, r, 2, scale_row[1], alt=alt, al="center", bold=True, nf="0.0")
        collection_rating_bg = {
            "Exceeds": C_GREEN,
            "Meets Expectations": C_GOLD,
            "Meets Expectations - Monitor": C_GOLD,
            "Below Expectations": C_ORANGE,
            "Unsatisfactory": C_RED,
        }.get(scale_row[2], C_WHITE)
        datl(ws15, r, 3, scale_row[2], bg=collection_rating_bg, bold=True)
        datl(ws15, r, 4, scale_row[3], alt=alt)
        r += 1

    r += 1
    # Legend - Outlet Growth
    sect(ws15, r, 1, "OUTLET GROWTH RATING SCALE & POINT ALLOCATION (of 15)", 16)
    r += 1
    for c, h in enumerate(
        [
            "Quarterly Active Outlet Growth %",
            "Points",
            "Rating",
            "Description",
        ],
        1,
    ):
        hdr2(ws15, r, c, h)
    r += 1

    outlet_scale_def = [
        ("8% or above", 15, "Outstanding", "Exceptional distributor network expansion"),
        ("5% – 7.9%", 10, "Exceeds", "Strong growth in active outlets"),
        ("3% – 4.9%", 8, "Meets Expectations", "Solid outlet growth"),
        ("1% – 2.9%", 5, "Meets Expectations", "Modest but positive outlet growth"),
        (
            "0% – 0.9% (flat)",
            4,
            "Below Expectations",
            "Minimal growth, network stagnation",
        ),
        (
            "Negative growth",
            0,
            "Unsatisfactory",
            "Net churn - distributor losses exceeded gains",
        ),
    ]

    for scale_row in outlet_scale_def:
        alt = False
        dat(ws15, r, 1, scale_row[0], alt=alt, al="center")
        dat(ws15, r, 2, scale_row[1], alt=alt, al="center", bold=True)
        outlet_rating_bg = {
            "Outstanding": C_GREEN,
            "Exceeds": C_GREEN,
            "Meets Expectations": C_GOLD,
            "Below Expectations": C_ORANGE,
            "Unsatisfactory": C_RED,
        }.get(scale_row[2], C_WHITE)
        datl(ws15, r, 3, scale_row[2], bg=outlet_rating_bg, bold=True)
        datl(ws15, r, 4, scale_row[3], alt=alt)
        r += 1

    r += 1
    sect(ws15, r, 1, "METRICS DEFINITION", 14)
    r += 1

    metric_defs = [
        (
            "Prior Q Active Outlets",
            "Active distributors/outlets at end of prior quarter (baseline for growth calculation)",
        ),
        (
            "Curr Q Active Outlets",
            "Active distributors/outlets in current quarter (≥2 purchases in 3-month rolling window)",
        ),
        (
            "Outlet Growth %",
            "(Current Q Active - Prior Q Active) ÷ Prior Q Active × 100 = percentage change in distributor base",
        ),
    ]

    for i, (metric, definition) in enumerate(metric_defs):
        alt = i % 2 == 1
        datl(ws15, r, 1, metric, alt=alt, bold=True)
        datl(ws15, r, 2, definition, alt=alt)
        ws15.merge_cells(f"B{r}:O{r}")
        r += 1

    widths(
        ws15,
        {
            "A": 22,
            "B": 18,
            "C": 20,
            "D": 14,
            "E": 14,
            "F": 14,
            "G": 16,
            "H": 14,
            "I": 16,
            "J": 16,
            "K": 14,
            "L": 12,
            "M": 16,
            "N": 16,
            "O": 16,
            "P": 16,
        },
    )

    print(f"  ✓ Quarterly Appraisal sheet generated ({QUARTER_LABEL})")

# ────────────────────────────────────────────────────────────
# SHEET: MONTH-ON-MONTH SALES VS COLLECTIONS (REP LEVEL)
# ────────────────────────────────────────────────────────────
if len(collections_raw) > 0:
    ws_mom = wb.create_sheet("16. MoM Sales vs Collections")
    freeze(ws_mom, "A3")
    r = 1

    sect(
        ws_mom,
        r,
        1,
        f"MONTH-ON-MONTH SALES VS COLLECTIONS — REP LEVEL | {QTD_LABEL}",
        14,
    )
    r += 1

    # Build header with all QTD months
    header_cols = ["Sales Rep", "Region", "Territory"]

    # Add columns for each month: Sales, Collections, Collection Rate %, % of Global Sales, % of Global Collections
    for m in QTD_MONTHS:
        header_cols.extend(
            [
                f"{MONTH_NAMES[m]} Sales",
                f"{MONTH_NAMES[m]} Collections",
                f"{MONTH_NAMES[m]} Collection Rate %",
                f"{MONTH_NAMES[m]} % of Global Sales",
                f"{MONTH_NAMES[m]} % of Global Coll",
            ]
        )

    # Add MoM % change columns
    for i in range(len(QTD_MONTHS) - 1):
        m1, m2 = QTD_MONTHS[i], QTD_MONTHS[i + 1]
        header_cols.extend(
            [
                f"{MONTH_NAMES[m1]} → {MONTH_NAMES[m2]} Sales %",
                f"{MONTH_NAMES[m1]} → {MONTH_NAMES[m2]} Coll %",
            ]
        )

    for c, h in enumerate(header_cols, 1):
        hdr(ws_mom, r, c, h)
    r += 1

    # Get data for all QTD months for reps
    rep_coll_dfs = []
    for m, y in [(m, RY) for m in QTD_MONTHS]:
        month_data = collections_by_rep_month[
            (collections_by_rep_month["Year"] == y)
            & (collections_by_rep_month["Month"] == m)
        ][
            ["Region", "Territory", "Rep", "Sales", "Collections", "Collection_Rate"]
        ].copy()
        month_data.columns = [
            "Region",
            "Territory",
            "Rep",
            f"Sales_{m}_{y}",
            f"Collections_{m}_{y}",
            f"Rate_{m}_{y}",
        ]
        rep_coll_dfs.append(month_data)

    # Merge all months
    mom_rep_df = rep_coll_dfs[0]
    for df in rep_coll_dfs[1:]:
        mom_rep_df = mom_rep_df.merge(
            df, on=["Region", "Territory", "Rep"], how="outer"
        )

    mom_rep_df = mom_rep_df.fillna(0)
    mom_rep_df = mom_rep_df.sort_values(f"Sales_{QTD_MONTHS[-1]}_{RY}", ascending=False)

    # Calculate global totals for each month
    global_totals = {}
    for m, y in [(m, RY) for m in QTD_MONTHS]:
        global_totals[f"Sales_{m}_{y}"] = mom_rep_df[f"Sales_{m}_{y}"].sum()
        global_totals[f"Collections_{m}_{y}"] = mom_rep_df[f"Collections_{m}_{y}"].sum()

    for i, row in mom_rep_df.iterrows():
        alt = i % 2 == 1
        datl(ws_mom, r, 1, row["Rep"], alt=alt, bold=True)
        datl(ws_mom, r, 2, row["Region"], alt=alt)
        datl(ws_mom, r, 3, row["Territory"], alt=alt)

        col_idx = 4
        month_sales_collections = []  # Track for MoM calculations

        # Display each month's data
        for m, y in [(m, RY) for m in QTD_MONTHS]:
            sales = row.get(f"Sales_{m}_{y}", 0)
            collections = row.get(f"Collections_{m}_{y}", 0)
            rate = row.get(f"Rate_{m}_{y}", np.nan)

            month_sales_collections.append((sales, collections))

            dat(ws_mom, r, col_idx, int(sales), alt=alt)
            col_idx += 1
            dat(ws_mom, r, col_idx, int(collections), alt=alt)
            col_idx += 1
            datn(ws_mom, r, col_idx, rate, alt=alt)
            col_idx += 1

            # % of Global Sales and Collections
            global_sales = global_totals[f"Sales_{m}_{y}"]
            global_coll = global_totals[f"Collections_{m}_{y}"]
            pct_sales = (sales / global_sales) if global_sales > 0 else 0
            pct_coll = (collections / global_coll) if global_coll > 0 else 0
            datn(ws_mom, r, col_idx, pct_sales, alt=alt)
            col_idx += 1
            datn(ws_mom, r, col_idx, pct_coll, alt=alt)
            col_idx += 1

        # Display MoM % changes
        for i_m in range(len(month_sales_collections) - 1):
            prev_sales, prev_coll = month_sales_collections[i_m]
            curr_sales, curr_coll = month_sales_collections[i_m + 1]

            sales_mom = pct_change(curr_sales, prev_sales)
            coll_mom = pct_change(curr_coll, prev_coll)

            datn(ws_mom, r, col_idx, sales_mom, alt=alt, color_code=True)
            col_idx += 1
            datn(ws_mom, r, col_idx, coll_mom, alt=alt, color_code=True)
            col_idx += 1

        r += 1

    # Add totals row
    datl(ws_mom, r, 1, "GLOBAL TOTAL", alt=False, bold=True, bg="E8E8E8")
    datl(ws_mom, r, 2, "", alt=False, bg="E8E8E8")
    datl(ws_mom, r, 3, "", alt=False, bg="E8E8E8")

    col_idx = 4
    for m, y in [(m, RY) for m in QTD_MONTHS]:
        global_sales = global_totals[f"Sales_{m}_{y}"]
        global_coll = global_totals[f"Collections_{m}_{y}"]
        global_rate = (global_coll / global_sales) if global_sales > 0 else np.nan

        dat(ws_mom, r, col_idx, int(global_sales), alt=False, bold=True, bg="E8E8E8")
        col_idx += 1
        dat(ws_mom, r, col_idx, int(global_coll), alt=False, bold=True, bg="E8E8E8")
        col_idx += 1
        datn(ws_mom, r, col_idx, global_rate, alt=False, bold=True, bg="E8E8E8")
        col_idx += 1
        datn(ws_mom, r, col_idx, 1.0, alt=False, bold=True, bg="E8E8E8")
        col_idx += 1
        datn(ws_mom, r, col_idx, 1.0, alt=False, bold=True, bg="E8E8E8")
        col_idx += 1

    # Skip MoM columns for totals row
    for i_m in range(len(QTD_MONTHS) - 1):
        dat(ws_mom, r, col_idx, "", alt=False, bg="E8E8E8")
        col_idx += 1
        dat(ws_mom, r, col_idx, "", alt=False, bg="E8E8E8")
        col_idx += 1

    r += 1

    widths(
        ws_mom,
        {chr(65 + i): 14 if i > 2 else 16 for i in range(len(header_cols))},
    )
    print("  ✓ Month-on-Month Sales vs Collections sheet generated")

    # ────────────────────────────────────────────────────────────
    # REGIONAL PERFORMANCE SECTION
    # ────────────────────────────────────────────────────────────
    r += 2

    sect(
        ws_mom,
        r,
        1,
        f"MONTH-ON-MONTH SALES VS COLLECTIONS — REGIONAL LEVEL | {QTD_LABEL}",
        14,
    )
    r += 1

    # Build header with all QTD months (Region only, no Territory)
    header_cols_regional = ["Region"]

    # Add columns for each month: Sales, Collections, Collection Rate %, % of Global Sales, % of Global Collections
    for m in QTD_MONTHS:
        header_cols_regional.extend(
            [
                f"{MONTH_NAMES[m]} Sales",
                f"{MONTH_NAMES[m]} Collections",
                f"{MONTH_NAMES[m]} Collection Rate %",
                f"{MONTH_NAMES[m]} % of Global Sales",
                f"{MONTH_NAMES[m]} % of Global Coll",
            ]
        )

    # Add MoM % change columns
    for i in range(len(QTD_MONTHS) - 1):
        m1, m2 = QTD_MONTHS[i], QTD_MONTHS[i + 1]
        header_cols_regional.extend(
            [
                f"{MONTH_NAMES[m1]} → {MONTH_NAMES[m2]} Sales %",
                f"{MONTH_NAMES[m1]} → {MONTH_NAMES[m2]} Coll %",
            ]
        )

    for c, h in enumerate(header_cols_regional, 1):
        hdr(ws_mom, r, c, h)
    r += 1

    # Aggregate rep data by region
    regional_agg = {}
    for i, row in mom_rep_df.iterrows():
        region = row["Region"]
        if region not in regional_agg:
            regional_agg[region] = {}

        for m, y in [(m, RY) for m in QTD_MONTHS]:
            key_sales = f"Sales_{m}_{y}"
            key_coll = f"Collections_{m}_{y}"
            key_rate = f"Rate_{m}_{y}"

            if key_sales not in regional_agg[region]:
                regional_agg[region][key_sales] = 0
                regional_agg[region][key_coll] = 0
                regional_agg[region][key_rate] = []

            regional_agg[region][key_sales] += row.get(key_sales, 0)
            regional_agg[region][key_coll] += row.get(key_coll, 0)
            regional_agg[region][key_rate].append(row.get(key_rate, 0))

    # Calculate regional collection rates (total regional collections / total regional sales)
    for region in regional_agg:
        for m, y in [(m, RY) for m in QTD_MONTHS]:
            key_sales = f"Sales_{m}_{y}"
            key_coll = f"Collections_{m}_{y}"
            key_rate = f"Rate_{m}_{y}"
            r_sales = regional_agg[region][key_sales]
            r_coll = regional_agg[region][key_coll]
            regional_agg[region][key_rate] = (r_coll / r_sales) if r_sales > 0 else np.nan

    # Sort regions by latest month sales
    last_month_key = f"Sales_{QTD_MONTHS[-1]}_{RY}"
    sorted_regions = sorted(
        regional_agg.items(),
        key=lambda x: x[1].get(last_month_key, 0),
        reverse=True,
    )

    # Display regional data
    for region_idx, (region, data) in enumerate(sorted_regions):
        alt = region_idx % 2 == 1
        datl(ws_mom, r, 1, region, alt=alt, bold=True)

        col_idx = 2
        month_sales_collections = []  # Track for MoM calculations

        # Display each month's data
        for m, y in [(m, RY) for m in QTD_MONTHS]:
            sales = data.get(f"Sales_{m}_{y}", 0)
            collections = data.get(f"Collections_{m}_{y}", 0)
            rate = data.get(f"Rate_{m}_{y}", np.nan)

            month_sales_collections.append((sales, collections))

            dat(ws_mom, r, col_idx, int(sales), alt=alt)
            col_idx += 1
            dat(ws_mom, r, col_idx, int(collections), alt=alt)
            col_idx += 1
            datn(ws_mom, r, col_idx, rate, alt=alt)
            col_idx += 1

            # % of Global Sales and Collections
            global_sales = global_totals[f"Sales_{m}_{y}"]
            global_coll = global_totals[f"Collections_{m}_{y}"]
            pct_sales = (sales / global_sales) if global_sales > 0 else 0
            pct_coll = (collections / global_coll) if global_coll > 0 else 0
            datn(ws_mom, r, col_idx, pct_sales, alt=alt)
            col_idx += 1
            datn(ws_mom, r, col_idx, pct_coll, alt=alt)
            col_idx += 1

        # Display MoM % changes
        for i_m in range(len(month_sales_collections) - 1):
            prev_sales, prev_coll = month_sales_collections[i_m]
            curr_sales, curr_coll = month_sales_collections[i_m + 1]

            sales_mom = pct_change(curr_sales, prev_sales)
            coll_mom = pct_change(curr_coll, prev_coll)

            datn(ws_mom, r, col_idx, sales_mom, alt=alt, color_code=True)
            col_idx += 1
            datn(ws_mom, r, col_idx, coll_mom, alt=alt, color_code=True)
            col_idx += 1

        r += 1

    # Add regional totals row
    datl(ws_mom, r, 1, "REGIONAL TOTAL", alt=False, bold=True, bg="D3D3D3")

    col_idx = 2
    for m, y in [(m, RY) for m in QTD_MONTHS]:
        regional_sales_total = sum(
            data.get(f"Sales_{m}_{y}", 0) for _, data in sorted_regions
        )
        regional_coll_total = sum(
            data.get(f"Collections_{m}_{y}", 0) for _, data in sorted_regions
        )
        regional_rate_total = (
            (regional_coll_total / regional_sales_total)
            if regional_sales_total > 0
            else np.nan
        )

        global_sales = global_totals[f"Sales_{m}_{y}"]
        global_coll = global_totals[f"Collections_{m}_{y}"]

        dat(
            ws_mom,
            r,
            col_idx,
            int(regional_sales_total),
            alt=False,
            bold=True,
            bg="D3D3D3",
        )
        col_idx += 1
        dat(
            ws_mom,
            r,
            col_idx,
            int(regional_coll_total),
            alt=False,
            bold=True,
            bg="D3D3D3",
        )
        col_idx += 1
        datn(ws_mom, r, col_idx, regional_rate_total, alt=False, bold=True, bg="D3D3D3")
        col_idx += 1
        datn(ws_mom, r, col_idx, 1.0, alt=False, bold=True, bg="D3D3D3")
        col_idx += 1
        datn(ws_mom, r, col_idx, 1.0, alt=False, bold=True, bg="D3D3D3")
        col_idx += 1

    # Skip MoM columns for totals row
    for i_m in range(len(QTD_MONTHS) - 1):
        dat(ws_mom, r, col_idx, "", alt=False, bg="D3D3D3")
        col_idx += 1
        dat(ws_mom, r, col_idx, "", alt=False, bg="D3D3D3")
        col_idx += 1

    r += 1

    widths(
        ws_mom,
        {chr(65 + i): 14 if i > 0 else 16 for i in range(len(header_cols_regional))},
    )

    # ────────────────────────────────────────────────────────────
    # REP COLLECTION PERFORMANCE RANKING (NEW INSIGHT)
    # ────────────────────────────────────────────────────────────
    r += 3
    sect(
        ws_mom,
        r,
        1,
        "💡 REP COLLECTION PERFORMANCE RANKING — Who is best at converting sales to cash?",
        14,
    )
    r += 1
    datl(
        ws_mom,
        r,
        1,
        "Lower % collected = cash tied up in credit = risk. Higher % = better cash conversion & credit discipline.",
        12,
    )
    r += 2

    perf_df = calc_rep_collection_performance()
    for c, h in enumerate(
        [
            "Rank",
            "Sales Rep",
            "Region",
            "Territory",
            f"{QTD_LABEL} Sales",
            f"{QTD_LABEL} Collections",
            "Collection Rate %",
            "Aged Receivables",
            f"{REPORT_LABEL} Rate",
            "MoM Trend",
            "AR % of Sales",
        ],
        1,
    ):
        hdr(ws_mom, r, c, h)
    r += 1

    for rank, (_, row) in enumerate(perf_df.iterrows(), 1):
        alt = rank % 2 == 1
        rate_bg = (
            C_GREEN
            if row["QTD_Rate"] >= 0.90
            else (C_GOLD if row["QTD_Rate"] >= 0.75 else C_RED)
        )
        dat(ws_mom, r, 1, rank, alt=alt, al="center")
        datl(ws_mom, r, 2, row["Rep"], alt=alt, bold=True)
        datl(ws_mom, r, 3, row["Region"], alt=alt)
        datl(ws_mom, r, 4, row["Territory"], alt=alt)
        dat(ws_mom, r, 5, int(row["QTD_Sales"]), alt=alt)
        dat(ws_mom, r, 6, int(row["QTD_Collections"]), alt=alt)
        datn(ws_mom, r, 7, row["QTD_Rate"], alt=alt, bg=rate_bg)
        dat(ws_mom, r, 8, int(row["Aged_Receivables"]), alt=alt)
        datn(ws_mom, r, 9, row["Current_Rate"], alt=alt)
        datn(ws_mom, r, 10, row["Rate_Trend"], alt=alt, color_code=True)
        datn(ws_mom, r, 11, row["AR_Pct_Sales"], alt=alt)
        r += 1

    # Totals
    if len(perf_df) > 0:
        tot_sales = float(perf_df["QTD_Sales"].sum())
        tot_collections = float(perf_df["QTD_Collections"].sum())
        tot_ar = float(perf_df["Aged_Receivables"].sum())
        avg_qtd_rate = tot_collections / tot_sales if tot_sales > 0 else 0
        avg_ar_pct_sales = tot_ar / tot_sales if tot_sales > 0 else 0

        # Weighted average current month rate
        valid_curr = perf_df[perf_df["Current_Rate"].notna()]
        if len(valid_curr) > 0:
            avg_curr_rate = valid_curr["Current_Rate"].mean()
        else:
            avg_curr_rate = np.nan

        tot(ws_mom, r, 1, "", left=True)
        tot(ws_mom, r, 2, "GLOBAL TOTAL", left=True)
        for c_ in [3, 4]:
            tot(ws_mom, r, c_, "")
        tot(ws_mom, r, 5, int(tot_sales))
        tot(ws_mom, r, 6, int(tot_collections))
        tot(ws_mom, r, 7, avg_qtd_rate if pd.notna(avg_qtd_rate) else "—", nf="0.0%" if pd.notna(avg_qtd_rate) else None)
        tot(ws_mom, r, 8, int(tot_ar))
        tot(ws_mom, r, 9, avg_curr_rate if pd.notna(avg_curr_rate) else "—", nf="0.0%" if pd.notna(avg_curr_rate) else None)
        tot(ws_mom, r, 10, "")
        tot(ws_mom, r, 11, avg_ar_pct_sales if pd.notna(avg_ar_pct_sales) else "—", nf="0.0%" if pd.notna(avg_ar_pct_sales) else None)
        r += 2

    # ────────────────────────────────────────────────────────────
    # BOTTOM PERFORMERS WARNING (NEW INSIGHT)
    # ────────────────────────────────────────────────────────────
    sect(
        ws_mom,
        r,
        1,
        "⚠️ BOTTOM 5 COLLECTION PERFORMERS — Priority for Credit Review",
        14,
    )
    r += 1
    datl(
        ws_mom,
        r,
        1,
        "These reps have the lowest collection rates. Investigate: loose credit terms? Distributor cash issues? Poor follow-up?",
        12,
    )
    r += 2

    bottom_df = calc_bottom_collection_reps()
    for c, h in enumerate(
        [
            "Sales Rep",
            "Region",
            "Territory",
            "QTD Sales",
            "Aged Receivables",
            "Collection Rate %",
            "Priority",
        ],
        1,
    ):
        hdr(ws_mom, r, c, h)
    r += 1

    for rank, (_, row) in enumerate(bottom_df.iterrows(), 1):
        alt = rank % 2 == 1
        priority = "🔴 URGENT" if row["QTD_Rate"] < 0.70 else "🟠 HIGH"
        datl(
            ws_mom,
            r,
            1,
            row["Rep"],
            alt=alt,
            bold=True,
            bg=C_RED if rank == 1 else None,
        )
        datl(ws_mom, r, 2, row["Region"], alt=alt, bg=C_RED if rank == 1 else None)
        datl(ws_mom, r, 3, row["Territory"], alt=alt, bg=C_RED if rank == 1 else None)
        dat(
            ws_mom,
            r,
            4,
            int(row["QTD_Sales"]),
            alt=alt,
            bg=C_RED if rank == 1 else None,
        )
        dat(
            ws_mom,
            r,
            5,
            int(row["Aged_Receivables"]),
            alt=alt,
            bg=C_RED if rank == 1 else None,
        )
        datn(ws_mom, r, 6, row["QTD_Rate"], alt=alt, bg=C_RED if rank == 1 else None)
        datl(
            ws_mom, r, 7, priority, alt=alt, bold=True, bg=C_RED if rank == 1 else None
        )
        r += 1
    r += 2

    # ────────────────────────────────────────────────────────────
    # COLLECTION TREND ANALYSIS (NEW INSIGHT)
    # ────────────────────────────────────────────────────────────
    sect(
        ws_mom,
        r,
        1,
        "📊 COLLECTION TREND ANALYSIS — Are collections keeping pace with sales?",
        14,
    )
    r += 1
    datl(
        ws_mom,
        r,
        1,
        "When sales grow but collections stall, it signals growing debt, credit problems, or collection issues.",
        12,
    )
    r += 2

    trend_df = calc_collection_trend_analysis()
    for c, h in enumerate(
        [
            "Sales Rep",
            "Region",
            "Territory",
            "Sales Growth %",
            "Collections Growth %",
            "Divergence",
            "Current Rate %",
            "Alert Status",
        ],
        1,
    ):
        hdr(ws_mom, r, c, h)
    r += 1

    for _, row in trend_df.iterrows():
        alt = _ % 2 == 1
        alert_bg = (
            C_RED
            if "SALES UP, COLLECTIONS FLAT" in row["Alert"] or "LAGGING" in row["Alert"]
            else (C_GREEN if "OUTPACING" in row["Alert"] else C_GOLD)
        )
        datl(ws_mom, r, 1, row["Rep"], alt=alt, bold=True)
        datl(ws_mom, r, 2, row["Region"], alt=alt)
        datl(ws_mom, r, 3, row["Territory"], alt=alt)
        datn(ws_mom, r, 4, row["Sales_Growth"], alt=alt, color_code=False)
        datn(ws_mom, r, 5, row["Collections_Growth"], alt=alt, color_code=False)
        datn(ws_mom, r, 6, row["Divergence"], alt=alt, color_code=True)
        datn(ws_mom, r, 7, row["Current_Rate"], alt=alt, color_code=False)
        datl(ws_mom, r, 8, row["Alert"], alt=alt, bold=True, bg=alert_bg)
        r += 1

    # ────────────────────────────────────────────────────────────
    # SHEET: MONTH-ON-MONTH SALES VS COLLECTIONS (DISTRIBUTOR LEVEL)
    # ────────────────────────────────────────────────────────────
    ws_mom_dist = wb.create_sheet("17. MoM Collections by Distributor")
    freeze(ws_mom_dist, "A3")
    r = 1

    sect(
        ws_mom_dist,
        r,
        1,
        f"SALES VS COLLECTIONS BY DISTRIBUTOR | {QTD_LABEL}",
        14,
    )
    r += 1

    # Build header with all QTD months
    header_cols_dist = ["Distributor", "Sales Rep", "Region"]

    # Add columns for each month: Sales, Collections, Collection Rate %
    for m in QTD_MONTHS:
        header_cols_dist.extend(
            [
                f"{MONTH_NAMES[m]} Sales",
                f"{MONTH_NAMES[m]} Collections",
                f"{MONTH_NAMES[m]} Collection Rate %",
            ]
        )

    # Add MoM % change columns
    for i in range(len(QTD_MONTHS) - 1):
        m1, m2 = QTD_MONTHS[i], QTD_MONTHS[i + 1]
        header_cols_dist.extend(
            [
                f"{MONTH_NAMES[m1]} → {MONTH_NAMES[m2]} Sales %",
                f"{MONTH_NAMES[m1]} → {MONTH_NAMES[m2]} Coll %",
            ]
        )

    for c, h in enumerate(header_cols_dist, 1):
        hdr(ws_mom_dist, r, c, h)
    r += 1

    # Get data for all QTD months for distributors
    dist_coll_dfs = []
    for m, y in [(m, RY) for m in QTD_MONTHS]:
        month_data = collections_by_dist_month[
            (collections_by_dist_month["Year"] == y)
            & (collections_by_dist_month["Month"] == m)
        ][
            [
                "Region",
                "Territory",
                "Rep",
                "Distributor",
                "Sales",
                "Collections",
                "Collection_Rate",
            ]
        ].copy()
        month_data.columns = [
            "Region",
            "Territory",
            "Rep",
            "Distributor",
            f"Sales_{m}_{y}",
            f"Collections_{m}_{y}",
            f"Rate_{m}_{y}",
        ]
        dist_coll_dfs.append(month_data)

    # Merge all months
    mom_dist_df = dist_coll_dfs[0]
    for df in dist_coll_dfs[1:]:
        mom_dist_df = mom_dist_df.merge(
            df, on=["Region", "Territory", "Rep", "Distributor"], how="outer"
        )

    mom_dist_df = mom_dist_df.fillna(0)
    mom_dist_df = mom_dist_df.sort_values(
        f"Sales_{QTD_MONTHS[0]}_{RY}", ascending=False
    )



    for i, row in mom_dist_df.iterrows():
        alt = i % 2 == 1
        datl(ws_mom_dist, r, 1, row["Distributor"], alt=alt, bold=True)
        datl(ws_mom_dist, r, 2, row["Rep"], alt=alt)
        datl(ws_mom_dist, r, 3, row["Region"], alt=alt)

        col_idx = 4
        month_sales_collections = []  # Track for MoM calculations

        # Display each month's data
        for m, y in [(m, RY) for m in QTD_MONTHS]:
            sales = row.get(f"Sales_{m}_{y}", 0)
            collections = row.get(f"Collections_{m}_{y}", 0)
            rate = row.get(f"Rate_{m}_{y}", np.nan)

            month_sales_collections.append((sales, collections))

            dat(ws_mom_dist, r, col_idx, int(sales), alt=alt)
            col_idx += 1
            dat(ws_mom_dist, r, col_idx, int(collections), alt=alt)
            col_idx += 1
            datn(ws_mom_dist, r, col_idx, rate, alt=alt)
            col_idx += 1

        # Display MoM % changes
        for i_m in range(len(month_sales_collections) - 1):
            prev_sales, prev_coll = month_sales_collections[i_m]
            curr_sales, curr_coll = month_sales_collections[i_m + 1]

            sales_mom = pct_change(curr_sales, prev_sales)
            coll_mom = pct_change(curr_coll, prev_coll)

            datn(ws_mom_dist, r, col_idx, sales_mom, alt=alt, color_code=True)
            col_idx += 1
            datn(ws_mom_dist, r, col_idx, coll_mom, alt=alt, color_code=True)
            col_idx += 1

        r += 1

    widths(
        ws_mom_dist,
        {chr(65 + i): 14 if i > 2 else 16 for i in range(len(header_cols_dist))},
    )
    print("  ✓ Month-on-Month Collections by Distributor sheet generated")

    # ────────────────────────────────────────────────────────────
    # DISTRIBUTOR PAYMENT RELIABILITY PROFILE (NEW INSIGHT)
    # ────────────────────────────────────────────────────────────
    r += 3
    sect(
        ws_mom_dist,
        r,
        1,
        "💡 DISTRIBUTOR PAYMENT RELIABILITY PROFILE — Who pays reliably?",
        14,
    )
    r += 1
    datl(
        ws_mom_dist,
        r,
        1,
        "Payment reliability is key to managing credit risk. Volatile payers are risky even if they pay on average.",
        12,
    )
    r += 2

    reliability_df = calc_distributor_payment_reliability()
    for c, h in enumerate(
        [
            "Distributor",
            "Sales Rep",
            "Region",
            "Status",
            f"{QTD_LABEL} Sales",
            f"{QTD_LABEL} Collections",
            "Collection Rate %",
            "Aged Receivables",
            "Payment Volatility",
            "Trend",
            "Risk Level",
        ],
        1,
    ):
        hdr(ws_mom_dist, r, c, h)
    r += 1

    for _, row in reliability_df.iterrows():
        alt = _ % 2 == 1
        risk_bg = (
            C_RED
            if "HIGH" in row["Risk_Level"]
            else (C_GOLD if "MODERATE" in row["Risk_Level"] else C_GREEN)
        )
        datl(ws_mom_dist, r, 1, row["Distributor"], alt=alt, bold=True)
        datl(ws_mom_dist, r, 2, row["Rep"], alt=alt)
        datl(ws_mom_dist, r, 3, row["Region"], alt=alt)
        datl(ws_mom_dist, r, 4, row["Status"], alt=alt)
        dat(ws_mom_dist, r, 5, int(row["QTD_Sales"]), alt=alt)
        dat(ws_mom_dist, r, 6, int(row["QTD_Collections"]), alt=alt)
        datn(ws_mom_dist, r, 7, row["Collection_Rate"], alt=alt)
        dat(ws_mom_dist, r, 8, int(row["Aged_Receivables"]), alt=alt)
        dat(
            ws_mom_dist,
            r,
            9,
            f"{row['Rate_Volatility']:.1%}",
            alt=alt,
            al="center",
            bg=C_RED if row["Rate_Volatility"] > 0.2 else None,
        )
        datn(ws_mom_dist, r, 10, row["Trend"], alt=alt, color_code=True)
        datl(ws_mom_dist, r, 11, row["Risk_Level"], alt=alt, bold=True, bg=risk_bg)
        r += 1

    # ────────────────────────────────────────────────────────────
    # SHEET: QUARTERLY QTD SALES VS COLLECTIONS (REP LEVEL)
    # ────────────────────────────────────────────────────────────
    ws_q = wb.create_sheet("18. Quarterly Sales vs Collections")
    freeze(ws_q, "A3")
    r = 1

    sect(
        ws_q,
        r,
        1,
        f"QUARTERLY SALES VS COLLECTIONS — REP LEVEL | {QTD_LABEL}",
        14,
    )
    r += 1
    for c, h in enumerate(
        [
            "Sales Rep",
            "Region",
            "Territory",
            "QTD Sales",
            "QTD Collections",
            "Collection Rate %",
            "Sales Target",
            "Sales Achievement %",
        ],
        1,
    ):
        hdr(ws_q, r, c, h)
    r += 1

    # Use aggregated QTD data
    qtd_rep_sorted = collections_qtd_rep.sort_values("Sales", ascending=False)

    for i, row in qtd_rep_sorted.iterrows():
        alt = i % 2 == 1
        datl(ws_q, r, 1, row["Rep"], alt=alt, bold=True)
        datl(ws_q, r, 2, row["Region"], alt=alt)
        datl(ws_q, r, 3, row["Territory"], alt=alt)

        dat(ws_q, r, 4, int(row["Sales"]), alt=alt)
        dat(ws_q, r, 5, int(row["Collections"]), alt=alt)
        datn(ws_q, r, 6, row["Collection_Rate"], alt=alt, bold=True)

        # Get target from rep_wide_df
        rep_name = row["Rep"]
        rep_target = rep_wide_df[rep_wide_df["Rep"] == rep_name]["QTD_Target"].values
        target = rep_target[0] if len(rep_target) > 0 else 0
        rep_actual = rep_wide_df[rep_wide_df["Rep"] == rep_name]["QTD_Total"].values
        actual = rep_actual[0] if len(rep_actual) > 0 else 0

        dat(ws_q, r, 7, int(target), alt=alt)
        achievement = (actual / target) if target > 0 else np.nan
        datn(ws_q, r, 8, achievement, alt=alt, color_code=False)

        r += 1

    # Global totals row for main sub-report
    if len(qtd_rep_sorted) > 0:
        tot_q_sales = float(qtd_rep_sorted["Sales"].sum())
        tot_q_coll = float(qtd_rep_sorted["Collections"].sum())
        tot_q_rate = tot_q_coll / tot_q_sales if tot_q_sales > 0 else np.nan

        # Sales Achievement uses actual sales (QTD_Total) and target from rep_wide_df
        # This ensures the achievement % reflects true sales vs target, not collections-data sales
        reps_in_sheet = qtd_rep_sorted["Rep"].tolist()
        rw_reps = rep_wide_df[rep_wide_df["Rep"].isin(reps_in_sheet)]
        g_actual_sales = float(rw_reps["QTD_Total"].sum()) if len(rw_reps) > 0 else tot_q_sales
        g_target = float(rw_reps["QTD_Target"].sum()) if len(rw_reps) > 0 else 0
        g_ach = g_actual_sales / g_target if g_target > 0 else np.nan

        tot(ws_q, r, 1, "GLOBAL TOTAL", left=True)
        for c_ in [2, 3]:
            tot(ws_q, r, c_, "")
        tot(ws_q, r, 4, int(tot_q_sales))
        tot(ws_q, r, 5, int(tot_q_coll))
        tot(ws_q, r, 6, tot_q_rate if pd.notna(tot_q_rate) else "—", nf="0.0%" if pd.notna(tot_q_rate) else None)
        tot(ws_q, r, 7, int(g_target))
        tot(ws_q, r, 8, g_ach if pd.notna(g_ach) else "—", nf="0.0%" if pd.notna(g_ach) else None)
        r += 2


    widths(
        ws_q,
        {
            "A": 20,
            "B": 16,
            "C": 16,
            "D": 14,
            "E": 18,
            "F": 18,
            "G": 14,
            "H": 18,
        },
    )
    print(f"  ✓ Quarterly Sales vs Collections sheet generated ({QTD_LABEL})")

    # ────────────────────────────────────────────────────────────
    # COLLECTION % TARGETS FOR REPS (NEW INSIGHT)
    # ────────────────────────────────────────────────────────────
    r += 3
    sect(
        ws_q,
        r,
        1,
        "🎯 SUGGESTED COLLECTION % TARGETS — Set accountability for cash, not just volume",
        14,
    )
    r += 1
    datl(
        ws_q,
        r,
        1,
        "Set collection % targets for each rep. Target = region average or rep's current rate (whichever is higher). Incentivize cash generation.",
        12,
    )
    r += 2

    targets_df = calc_collection_targets()
    for c, h in enumerate(
        [
            "Sales Rep",
            "Region",
            "Territory",
            "Current Rate %",
            "Region Average %",
            "Suggested Target %",
            "Gap to Target",
            "Incentive",
            "Risk Factor",
        ],
        1,
    ):
        hdr(ws_q, r, c, h)
    r += 1

    for _, row in targets_df.iterrows():
        alt = _ % 2 == 1
        gap_bg = (
            C_RED
            if row["Gap_to_Target"] > 0.15
            else (C_GOLD if row["Gap_to_Target"] > 0.05 else C_GREEN)
        )
        inc_bg = C_GREEN if row["Incentive"] == "MAINTAIN" else C_GOLD
        risk_color = C_RED if "HIGH" in row["Risk_Factor"] else "000000"

        datl(ws_q, r, 1, row["Rep"], alt=alt, bold=True)
        datl(ws_q, r, 2, row["Region"], alt=alt)
        datl(ws_q, r, 3, row["Territory"], alt=alt)
        datn(ws_q, r, 4, row["Current_Rate"], alt=alt, color_code=False)
        datn(ws_q, r, 5, row["Region_Avg"], alt=alt, color_code=False)
        datn(ws_q, r, 6, row["Suggested_Target"], alt=alt, color_code=False)
        datn(ws_q, r, 7, row["Gap_to_Target"], alt=alt, bg=gap_bg)
        datl(ws_q, r, 8, row["Incentive"], alt=alt, bold=True, bg=inc_bg)
        datl(ws_q, r, 9, row["Risk_Factor"], alt=alt, color=risk_color, bold=True)
        r += 1

    # Average totals row for Suggested Collection % Targets sub-report
    if len(targets_df) > 0:
        avg_curr = targets_df["Current_Rate"].mean()
        avg_reg = targets_df["Region_Avg"].mean()
        avg_sug = targets_df["Suggested_Target"].mean()
        avg_gap = targets_df["Gap_to_Target"].mean()

        tot(ws_q, r, 1, "AVERAGE TOTAL", left=True)
        for c_ in [2, 3]:
            tot(ws_q, r, c_, "")
        tot(ws_q, r, 4, avg_curr if pd.notna(avg_curr) else "—", nf="0.0%" if pd.notna(avg_curr) else None)
        tot(ws_q, r, 5, avg_reg if pd.notna(avg_reg) else "—", nf="0.0%" if pd.notna(avg_reg) else None)
        tot(ws_q, r, 6, avg_sug if pd.notna(avg_sug) else "—", nf="0.0%" if pd.notna(avg_sug) else None)
        tot(ws_q, r, 7, avg_gap if pd.notna(avg_gap) else "—", nf="0.0%" if pd.notna(avg_gap) else None)
        for c_ in [8, 9]:
            tot(ws_q, r, c_, "")
        r += 2

    # ────────────────────────────────────────────────────────────
    # SHEET: QUARTERLY QTD SALES VS COLLECTIONS (DISTRIBUTOR LEVEL)
    # ────────────────────────────────────────────────────────────
    ws_q_dist = wb.create_sheet("19. Quarterly Collections by Distributor")
    freeze(ws_q_dist, "A3")
    r = 1

    sect(
        ws_q_dist,
        r,
        1,
        f"QUARTERLY SALES VS COLLECTIONS BY DISTRIBUTOR | {QTD_LABEL}",
        14,
    )
    r += 1
    for c, h in enumerate(
        [
            "Distributor",
            "Sales Rep",
            "Region",
            "QTD Sales",
            "QTD Collections",
            "Collection Rate %",
        ],
        1,
    ):
        hdr(ws_q_dist, r, c, h)
    r += 1

    # Use aggregated QTD data
    qtd_dist_sorted = collections_qtd_dist.sort_values("Sales", ascending=False)

    for i, row in qtd_dist_sorted.iterrows():
        alt = i % 2 == 1
        datl(ws_q_dist, r, 1, row["Distributor"], alt=alt, bold=True)
        datl(ws_q_dist, r, 2, row["Rep"], alt=alt)
        datl(ws_q_dist, r, 3, row["Region"], alt=alt)

        dat(ws_q_dist, r, 4, int(row["Sales"]), alt=alt)
        dat(ws_q_dist, r, 5, int(row["Collections"]), alt=alt)
        datn(ws_q_dist, r, 6, row["Collection_Rate"], alt=alt, bold=True)

        r += 1

    widths(
        ws_q_dist,
        {
            "A": 22,
            "B": 18,
            "C": 16,
            "D": 14,
            "E": 18,
            "F": 18,
        },
    )
    print(f"  ✓ Quarterly Collections by Distributor sheet generated ({QTD_LABEL})")

    # ────────────────────────────────────────────────────────────
    # SHEET 20: COLLECTIONS ACTION PLAN (NEW COMPREHENSIVE SUMMARY)
    # ────────────────────────────────────────────────────────────
    ws_action = wb.create_sheet("20. Collections Action Plan")
    ws_action.sheet_view.showGridLines = False
    for col, w in zip("ABCDEFGH", [4, 22, 20, 18, 18, 18, 18, 18]):
        ws_action.column_dimensions[col].width = w

    r = 1
    ws_action.row_dimensions[r].height = 10
    r += 1

    # Title
    ws_action.merge_cells(f"B{r}:H{r}")
    c = ws_action.cell(r, 2, "COLLECTIONS ACTION PLAN — Sales vs Collections Insights")
    c.font = fnt("FFFFFF", True, 18)
    c.fill = fill(C_NAVY)
    c.alignment = Alignment(horizontal="center", vertical="center")
    ws_action.row_dimensions[r].height = 36
    r += 1

    ws_action.merge_cells(f"B{r}:H{r}")
    c = ws_action.cell(
        r, 2, f"6 Actionable Insights to Increase Collections — {QUARTER_LABEL}"
    )
    c.font = fnt("FFFFFF", True, 13)
    c.fill = fill(C_BLUE)
    c.alignment = Alignment(horizontal="center", vertical="center")
    ws_action.row_dimensions[r].height = 24
    r += 2

    # Insight 1: Rep Rankings by Collection Rate
    sect(ws_action, r, 1, "1️⃣  REP COLLECTION PERFORMANCE RANKING", 8)
    r += 1
    datl(ws_action, r, 1, "Insight:", 1)
    ws_action.merge_cells(f"B{r}:H{r}")
    datl(
        ws_action,
        r,
        2,
        "Rank reps by Collection Rate %, not just sales volume.",
        1,
        bold=False,
    )
    r += 1
    datl(ws_action, r, 1, "Why it matters:", 1)
    ws_action.merge_cells(f"B{r}:H{r}")
    datl(
        ws_action,
        r,
        2,
        "High sales reps with low collection rates are actually tying up cash. Cash conversion is the real metric.",
        1,
        bold=False,
    )
    r += 1
    datl(ws_action, r, 1, "Action:", 1)
    ws_action.merge_cells(f"B{r}:H{r}")
    datl(
        ws_action,
        r,
        2,
        "See Sheet 16 for full ranking. Identify mentors (highest collection %) to coach others.",
        1,
        bold=False,
    )
    r += 1

    perf_top = calc_rep_collection_performance().head(3)
    if len(perf_top) > 0:
        datl(ws_action, r, 1, "Top 3 Cash Converters:", 1)
        for idx, (_, rep) in enumerate(perf_top.iterrows(), 1):
            ws_action.merge_cells(f"B{r}:H{r}")
            datl(
                ws_action,
                r,
                2,
                f"#{idx} {rep['Rep']} ({rep['Region']}) — {rep['QTD_Rate']:.0%} collection rate",
                1,
                bold=False,
                bg=C_GREEN,
            )
            r += 1

    r += 1

    # Insight 2: Bottom Performers
    sect(ws_action, r, 1, "2️⃣  BOTTOM COLLECTION PERFORMERS — URGENT REVIEW", 8)
    r += 1
    datl(ws_action, r, 1, "Insight:", 1)
    ws_action.merge_cells(f"B{r}:H{r}")
    datl(
        ws_action,
        r,
        2,
        "Identify bottom 5 reps with lowest collection rates.",
        1,
        bold=False,
    )
    r += 1
    datl(ws_action, r, 1, "Why it matters:", 1)
    ws_action.merge_cells(f"B{r}:H{r}")
    datl(
        ws_action,
        r,
        2,
        "These reps may have loose credit terms, poor follow-up, or face distributor cash issues. Priority for intervention.",
        1,
        bold=False,
    )
    r += 1
    datl(ws_action, r, 1, "Action:", 1)
    ws_action.merge_cells(f"B{r}:H{r}")
    datl(
        ws_action,
        r,
        2,
        "Schedule 1-on-1 meetings with bottom 5. Discuss: credit limits? Collection follow-up? Distributor issues?",
        1,
        bold=False,
    )
    r += 1

    bottom_perfs = calc_bottom_collection_reps()
    if len(bottom_perfs) > 0:
        datl(ws_action, r, 1, "Bottom Performers:", 1)
        for idx, (_, rep) in enumerate(bottom_perfs.iterrows(), 1):
            ws_action.merge_cells(f"B{r}:H{r}")
            datl(
                ws_action,
                r,
                2,
                f"#{idx} {rep['Rep']} ({rep['Region']}) — {rep['QTD_Rate']:.0%} rate, {int(rep['Aged_Receivables']):,} aged receivables",
                1,
                bold=False,
                bg=C_RED if idx == 1 else C_ORANGE,
            )
            r += 1

    r += 1

    # Insight 3: Distributor Profiling
    sect(ws_action, r, 1, "3️⃣  DISTRIBUTOR PAYMENT RELIABILITY PROFILES", 8)
    r += 1
    datl(ws_action, r, 1, "Insight:", 1)
    ws_action.merge_cells(f"B{r}:H{r}")
    datl(
        ws_action,
        r,
        2,
        "Profile distributors by payment history: reliable vs risky payers.",
        1,
        bold=False,
    )
    r += 1
    datl(ws_action, r, 1, "Why it matters:", 1)
    ws_action.merge_cells(f"B{r}:H{r}")
    datl(
        ws_action,
        r,
        2,
        "Inconsistent payers (high volatility) are risky even if they pay on average. Adjust credit terms accordingly.",
        1,
        bold=False,
    )
    r += 1
    datl(ws_action, r, 1, "Action:", 1)
    ws_action.merge_cells(f"B{r}:H{r}")
    datl(
        ws_action,
        r,
        2,
        "See Sheet 17. Separate 'good payers' from 'chronic defaulters'. Tighten credit for high-risk distributors.",
        1,
        bold=False,
    )
    r += 1

    reliability_df = calc_distributor_payment_reliability()
    high_risk_dists = (
        reliability_df[reliability_df["Risk_Level"].str.contains("HIGH")]
        if len(reliability_df) > 0
        else pd.DataFrame()
    )
    if len(high_risk_dists) > 0:
        datl(ws_action, r, 1, f"High Risk Distributors ({len(high_risk_dists)}):", 1)
        for idx, (_, dist) in enumerate(high_risk_dists.head(3).iterrows(), 1):
            ws_action.merge_cells(f"B{r}:H{r}")
            datl(
                ws_action,
                r,
                2,
                f"• {dist['Distributor']} ({dist['Rep']}) — {dist['Collection_Rate']:.0%} rate, {dist['Aged_Receivables']:,.0f} aged AR",
                1,
                bold=False,
                bg=C_RED,
            )
            r += 1

    r += 1

    # Insight 4: Collection Targets
    sect(ws_action, r, 1, "4️⃣  SET COLLECTION % TARGETS FOR REPS", 8)
    r += 1
    datl(ws_action, r, 1, "Insight:", 1)
    ws_action.merge_cells(f"B{r}:H{r}")
    datl(
        ws_action,
        r,
        2,
        "Set individual collection % targets based on region average + rep's current performance.",
        1,
        bold=False,
    )
    r += 1
    datl(ws_action, r, 1, "Why it matters:", 1)
    ws_action.merge_cells(f"B{r}:H{r}")
    datl(
        ws_action,
        r,
        2,
        "Creates accountability for CASH generation, not just volume. Rewards good credit discipline.",
        1,
        bold=False,
    )
    r += 1
    datl(ws_action, r, 1, "Action:", 1)
    ws_action.merge_cells(f"B{r}:H{r}")
    datl(
        ws_action,
        r,
        2,
        "See Sheet 18. Implement collection % targets next quarter. Tie to compensation/incentives.",
        1,
        bold=False,
    )
    r += 1

    targets = calc_collection_targets()
    if len(targets) > 0:
        avg_gap = targets["Gap_to_Target"].mean()
        datl(ws_action, r, 1, "Average Gap to Target:", 1)
        ws_action.merge_cells(f"B{r}:H{r}")
        gap_text = (
            f"{avg_gap:.1%} (reps need to improve collection rates by this average)"
        )
        gap_bg = C_RED if avg_gap > 0.10 else (C_GOLD if avg_gap > 0.05 else C_GREEN)
        datl(ws_action, r, 2, gap_text, 1, bold=True, bg=gap_bg)
        r += 1

    r += 1

    # Insight 5: Trend Monitoring
    sect(ws_action, r, 1, "5️⃣  MONITOR MoM COLLECTION TRENDS", 8)
    r += 1
    datl(ws_action, r, 1, "Insight:", 1)
    ws_action.merge_cells(f"B{r}:H{r}")
    datl(
        ws_action,
        r,
        2,
        "Track if collections are keeping pace with sales growth.",
        1,
        bold=False,
    )
    r += 1
    datl(ws_action, r, 1, "Why it matters:", 1)
    ws_action.merge_cells(f"B{r}:H{r}")
    datl(
        ws_action,
        r,
        2,
        "Sales growing but collections stalling = early warning of credit problems or bad receivables.",
        1,
        bold=False,
    )
    r += 1
    datl(ws_action, r, 1, "Action:", 1)
    ws_action.merge_cells(f"B{r}:H{r}")
    datl(
        ws_action,
        r,
        2,
        "See Sheet 16 Collection Trend section. Flag reps with 'SALES UP, COLLECTIONS FLAT' alert immediately.",
        1,
        bold=False,
    )
    r += 1

    trend = calc_collection_trend_analysis()
    alerts = (
        trend[trend["Alert"].str.contains("SALES UP|LAGGING")]
        if len(trend) > 0
        else pd.DataFrame()
    )
    if len(alerts) > 0:
        datl(ws_action, r, 1, f"⚠️  ALERTS FLAGGED ({len(alerts)}):", 1)
        for idx, (_, alrt) in enumerate(alerts.iterrows(), 1):
            ws_action.merge_cells(f"B{r}:H{r}")
            datl(
                ws_action,
                r,
                2,
                f"• {alrt['Rep']} ({alrt['Territory']}) — {alrt['Alert']}",
                1,
                bold=False,
                bg=C_RED,
            )
            r += 1

    r += 1

    # Insight 6: Key Metrics to Track
    sect(ws_action, r, 1, "6️⃣  KEY METRICS TO TRACK MONTHLY", 8)
    r += 1
    datl(ws_action, r, 1, "Metric", 1)
    datl(ws_action, r, 2, "Formula", 1)
    datl(ws_action, r, 3, "Target", 1)
    datl(ws_action, r, 4, "Current", 1)
    r += 1

    metrics_to_track = [
        (
            "Global Collection Rate",
            "Total Collections ÷ Total Sales",
            "≥ 90%",
            f"{(collections_qtd_rep['Collections'].sum() / collections_qtd_rep['Sales'].sum() * 100) if collections_qtd_rep['Sales'].sum() > 0 else 0:.1f}%",
        ),
        (
            "Aged Receivables (QTD)",
            "Total Sales - Total Collections",
            "< 10% of sales",
            f"{((collections_qtd_rep['Sales'].sum() - collections_qtd_rep['Collections'].sum()) / collections_qtd_rep['Sales'].sum() * 100) if collections_qtd_rep['Sales'].sum() > 0 else 0:.1f}% of sales",
        ),
        (
            "Distributor Churn",
            "Churned status count",
            "< 5% of total",
            f"{(dealer_combined['Status'] == 'Churned').sum()} distributors",
        ),
    ]

    # Collection Rate Variance - handle empty case
    perf_df_for_variance = calc_rep_collection_performance()
    if len(perf_df_for_variance) > 0:
        rate_variance_str = f"{perf_df_for_variance['QTD_Rate'].std():.1%}"
    else:
        rate_variance_str = "N/A"

    metrics_to_track.append(
        (
            "Collection Rate Variance",
            "Std Dev of rep collection rates",
            "< 15%",
            rate_variance_str,
        )
    )

    for met_idx, (metric, formula, target, current) in enumerate(metrics_to_track):
        alt = met_idx % 2 == 1
        datl(ws_action, r, 1, metric, alt=alt, bold=True)
        datl(ws_action, r, 2, formula, alt=alt)
        datl(ws_action, r, 3, target, alt=alt)
        datl(ws_action, r, 4, current, alt=alt, bold=True)
        r += 1

    print("  ✓ Collections Action Plan sheet generated")

# ────────────────────────────────────────────────────────────
# SHEET 21 (CONDITIONAL): QUARTER-ON-QUARTER (QoQ) PERFORMANCE
# Captures QoQ Sales Progression & Collection Rate Dynamics across
# Global, Regional, and Sales Rep levels.
# Generated when IS_QUARTER_END is True.
# Dynamically expands to include Q4 Sales, Q4oQ3 Change, Q4 CR %,
# and Q4oQ3 CR % when running for December (Q4 close).
# ────────────────────────────────────────────────────────────
if IS_QUARTER_END:
    ws21 = wb.create_sheet("21. QoQ Performance")
    ws21.sheet_view.showGridLines = True
    freeze(ws21, "A5")
    r = 1

    # Active quarters for the reporting year (e.g. [1, 2, 3] when RQ=3; [1, 2, 3, 4] when RQ=4 / December)
    quarters = list(range(1, RQ + 1)) if RQ >= 2 else [1]
    curr_q_label = QUARTER_LABEL

    # Dynamic headers
    t1_headers = (
        ["#", "Region / Dimension", "Territories", "Active Reps"]
        + [f"Q{q} {RY} Sales" for q in quarters]
        + [f"Q{q}oQ{q-1} Change" for q in range(2, RQ + 1)]
        + [f"Q{q} {RY} CR %" for q in quarters]
        + [f"Q{q}oQ{q-1} CR %" for q in range(2, RQ + 1)]
        + ["Strategic Trajectory"]
    )
    t2_headers = (
        ["Rank", "Sales Rep", "Region", "Territory"]
        + [f"Q{q} {RY} Sales" for q in quarters]
        + [f"Q{q}oQ{q-1} Change" for q in range(2, RQ + 1)]
        + [f"Q{q} {RY} CR %" for q in quarters]
        + [f"Q{q}oQ{q-1} CR %" for q in range(2, RQ + 1)]
        + ["Strategic Trajectory"]
    )
    num_cols = len(t1_headers)

    # Set column widths dynamically
    col_widths = {
        1: 6,
        2: 24,
        3: 16,
        4: 16,
    }
    c_idx = 5
    for _ in quarters:
        col_widths[c_idx] = 15
        c_idx += 1
    for _ in range(2, RQ + 1):
        col_widths[c_idx] = 15
        c_idx += 1
    for _ in quarters:
        col_widths[c_idx] = 14
        c_idx += 1
    for _ in range(2, RQ + 1):
        col_widths[c_idx] = 14
        c_idx += 1
    col_widths[c_idx] = 32

    for c_num, w in col_widths.items():
        ws21.column_dimensions[get_column_letter(c_num)].width = w

    # Title Banner
    sect(
        ws21,
        r,
        1,
        f"QUARTER-ON-QUARTER (QoQ) PERFORMANCE — Q1–Q{RQ} {RY} | Executive Sales & Collections Dynamics",
        num_cols,
    )
    r += 1
    ws21.row_dimensions[r].height = 20
    ws21.cell(
        r,
        1,
        f"Quarter-on-Quarter Sales Progression & Collection Rate Dynamics across Global, Regional, and Sales Rep Dimensions — {curr_q_label} Close",
    ).font = fnt(C_NAVY, bold=True, sz=10)
    r += 2

    # Assessment helper
    def assess_qoq(sales_growth, cr_diff):
        if (sales_growth is None or pd.isna(sales_growth)) and (cr_diff is None or pd.isna(cr_diff)):
            return "Data Insufficient"
        sg = sales_growth if (sales_growth is not None and pd.notna(sales_growth)) else 0.0
        cd = cr_diff if (cr_diff is not None and pd.notna(cr_diff)) else 0.0
        if sg > 0.05 and cd >= 0.0:
            return "🚀 Top Performer (Sales ↑, CR ↑)"
        elif sg > 0.05 and cd < 0.0:
            return "⚠️ Volume Growth (Sales ↑, CR ↓)"
        elif sg < -0.05 and cd >= 0.0:
            return "🔄 Collection Turnaround (Sales ↓, CR ↑)"
        elif sg < -0.05 and cd < 0.0:
            return "🔻 Underperforming (Sales ↓, CR ↓)"
        elif sg >= 0.0:
            return "✓ Stable Expansion"
        else:
            return "→ Flat / Monitoring"

    # 1. Rep Sales & Collections Data across quarters
    rep_lookup = rep_raw.groupby("Rep")[["Region", "Territory"]].first().reset_index()
    all_reps = sorted(rep_raw["Rep"].unique().tolist())
    qoq_rep_df = pd.DataFrame({"Rep": all_reps})
    qoq_rep_df = qoq_rep_df.merge(rep_lookup, on="Rep", how="left")
    qoq_rep_df["Region"] = qoq_rep_df["Region"].fillna("Unknown")
    qoq_rep_df["Territory"] = qoq_rep_df["Territory"].fillna("General")

    for q in quarters:
        qm = quarter_months(q)
        # Sales
        qs = (
            rep_raw[(rep_raw["Year"] == RY) & (rep_raw["Month"].isin(qm))]
            .groupby("Rep")["Actual"]
            .sum()
            .reset_index()
            .rename(columns={"Actual": f"Q{q}_Sales"})
        )
        qoq_rep_df = qoq_rep_df.merge(qs, on="Rep", how="left").fillna({f"Q{q}_Sales": 0})

        # Collections
        if len(collections_raw) > 0:
            qc = (
                collections_raw[(collections_raw["Year"] == RY) & (collections_raw["Month"].isin(qm))]
                .groupby("Rep")[["Sales", "Collections"]]
                .sum()
                .reset_index()
                .rename(columns={"Sales": f"Q{q}_Coll_Sales", "Collections": f"Q{q}_Coll"})
            )
            qoq_rep_df = qoq_rep_df.merge(qc, on="Rep", how="left").fillna(
                {f"Q{q}_Coll_Sales": 0, f"Q{q}_Coll": 0}
            )
            qoq_rep_df[f"Q{q}_CR"] = np.where(
                qoq_rep_df[f"Q{q}_Coll_Sales"] > 0,
                qoq_rep_df[f"Q{q}_Coll"] / qoq_rep_df[f"Q{q}_Coll_Sales"],
                np.nan,
            )
        else:
            qoq_rep_df[f"Q{q}_Coll_Sales"] = 0
            qoq_rep_df[f"Q{q}_Coll"] = np.nan
            qoq_rep_df[f"Q{q}_CR"] = np.nan

    # Compute QoQ changes for Reps
    for q in range(2, max(quarters) + 1):
        prev_q = q - 1
        qoq_rep_df[f"Q{q}oQ{prev_q}_Sales_Chg"] = qoq_rep_df.apply(
            lambda x: pct_change(x[f"Q{q}_Sales"], x[f"Q{prev_q}_Sales"]), axis=1
        )
        qoq_rep_df[f"Q{q}oQ{prev_q}_CR_Chg"] = np.where(
            pd.notna(qoq_rep_df[f"Q{q}_CR"]) & pd.notna(qoq_rep_df[f"Q{prev_q}_CR"]),
            qoq_rep_df[f"Q{q}_CR"] - qoq_rep_df[f"Q{prev_q}_CR"],
            np.nan,
        )

    # Trajectory: First-Active-Quarter Baseline (compare first Q with sales > 0 to latest Q)
    latest_q = max(quarters)
    latest_prev_q = latest_q - 1 if latest_q > 1 else 1
    latest_pair = f"Q{latest_q}oQ{latest_prev_q}"

    def rep_trajectory(row):
        # Find first quarter in which rep has non-zero sales
        base_q = None
        for q in quarters:
            if row.get(f"Q{q}_Sales", 0) > 0:
                base_q = q
                break
        # Must have a baseline AND it must be before the latest quarter
        if base_q is None or base_q == latest_q:
            return "Data Insufficient"
        base_sales = row.get(f"Q{base_q}_Sales", 0)
        latest_sales = row.get(f"Q{latest_q}_Sales", 0)
        sales_chg = pct_change(latest_sales, base_sales)
        base_cr = row.get(f"Q{base_q}_CR", np.nan)
        latest_cr = row.get(f"Q{latest_q}_CR", np.nan)
        cr_chg = (latest_cr - base_cr) if (pd.notna(latest_cr) and pd.notna(base_cr)) else np.nan
        return assess_qoq(sales_chg, cr_chg)

    qoq_rep_df["Strategic_Trajectory"] = qoq_rep_df.apply(rep_trajectory, axis=1)

    # 2. Regional & Global Calculations
    sorted_regions = sorted(
        [r for r in rep_raw["Region"].unique() if r and r != "Unknown"]
    )

    # Prepare regional and global metrics per quarter
    reg_q_sales = {}
    reg_q_cr = {}
    g_q_sales = {}
    g_q_cr = {}

    for q in quarters:
        qm = quarter_months(q)
        reg_s = (
            rep_raw[(rep_raw["Year"] == RY) & (rep_raw["Month"].isin(qm))]
            .groupby("Region")["Actual"]
            .sum()
        )
        reg_q_sales[q] = reg_s
        g_q_sales[q] = float(reg_s.sum())

        if len(collections_raw) > 0:
            reg_c = (
                collections_raw[(collections_raw["Year"] == RY) & (collections_raw["Month"].isin(qm))]
                .groupby("Region")[["Sales", "Collections"]]
                .sum()
            )
            cr_dict = {}
            for r_name in sorted_regions:
                if r_name in reg_c.index and reg_c.loc[r_name, "Sales"] > 0:
                    cr_dict[r_name] = float(reg_c.loc[r_name, "Collections"]) / float(reg_c.loc[r_name, "Sales"])
                else:
                    cr_dict[r_name] = np.nan
            reg_q_cr[q] = cr_dict

            tot_s = float(reg_c["Sales"].sum())
            tot_c = float(reg_c["Collections"].sum())
            g_q_cr[q] = (tot_c / tot_s) if tot_s > 0 else np.nan
        else:
            reg_q_cr[q] = {r_name: np.nan for r_name in sorted_regions}
            g_q_cr[q] = np.nan

    # Regional & Global changes
    reg_q_sales_chg = {}
    reg_q_cr_chg = {}
    g_q_sales_chg = {}
    g_q_cr_chg = {}

    for q in range(2, max(quarters) + 1):
        prev_q = q - 1
        pair_key = f"Q{q}oQ{prev_q}"
        # Regional
        s_chg_dict = {}
        cr_chg_dict = {}
        for r_name in sorted_regions:
            s_curr = reg_q_sales[q].get(r_name, 0)
            s_prev = reg_q_sales[prev_q].get(r_name, 0)
            s_chg_dict[r_name] = pct_change(s_curr, s_prev)

            cr_curr = reg_q_cr[q].get(r_name, np.nan)
            cr_prev = reg_q_cr[prev_q].get(r_name, np.nan)
            cr_chg_dict[r_name] = (cr_curr - cr_prev) if (pd.notna(cr_curr) and pd.notna(cr_prev)) else np.nan

        reg_q_sales_chg[pair_key] = s_chg_dict
        reg_q_cr_chg[pair_key] = cr_chg_dict

        # Global
        g_s_curr = g_q_sales[q]
        g_s_prev = g_q_sales[prev_q]
        g_q_sales_chg[pair_key] = pct_change(g_s_curr, g_s_prev)

        g_cr_curr = g_q_cr[q]
        g_cr_prev = g_q_cr[prev_q]
        g_q_cr_chg[pair_key] = (g_cr_curr - g_cr_prev) if (pd.notna(g_cr_curr) and pd.notna(g_cr_prev)) else np.nan

    g_trajectory = assess_qoq(
        g_q_sales_chg.get(latest_pair),
        g_q_cr_chg.get(latest_pair),
    )

    # --- Refactored: First-Active-Quarter Baseline trajectories ---
    # Global: use Q1 as baseline (always present); fall back to first Q with sales > 0
    g_base_q = next((q for q in quarters if g_q_sales.get(q, 0) > 0), None)
    g_latest_q = latest_q
    if g_base_q is None or g_base_q == g_latest_q:
        g_trajectory = "Data Insufficient"
    else:
        g_traj_sales_chg = pct_change(g_q_sales[g_latest_q], g_q_sales[g_base_q])
        g_base_cr = g_q_cr.get(g_base_q, np.nan)
        g_latest_cr = g_q_cr.get(g_latest_q, np.nan)
        g_traj_cr_chg = (g_latest_cr - g_base_cr) if (pd.notna(g_latest_cr) and pd.notna(g_base_cr)) else np.nan
        g_trajectory = assess_qoq(g_traj_sales_chg, g_traj_cr_chg)

    # Regional: same first-active-quarter baseline per region
    reg_trajectory = {}
    for r_name in sorted_regions:
        r_base_q = next((q for q in quarters if reg_q_sales[q].get(r_name, 0) > 0), None)
        if r_base_q is None or r_base_q == latest_q:
            reg_trajectory[r_name] = "Data Insufficient"
        else:
            r_s_chg = pct_change(reg_q_sales[latest_q].get(r_name, 0), reg_q_sales[r_base_q].get(r_name, 0))
            r_base_cr = reg_q_cr[r_base_q].get(r_name, np.nan)
            r_latest_cr = reg_q_cr[latest_q].get(r_name, np.nan)
            r_cr_chg = (r_latest_cr - r_base_cr) if (pd.notna(r_latest_cr) and pd.notna(r_base_cr)) else np.nan
            reg_trajectory[r_name] = assess_qoq(r_s_chg, r_cr_chg)

    # ════════════════════════════════════════════════════════════
    # TABLE 1: GLOBAL & REGIONAL PERFORMANCE
    # ════════════════════════════════════════════════════════════
    sect(ws21, r, 1, "1️⃣  GLOBAL & REGIONAL QUARTER-ON-QUARTER PERFORMANCE", num_cols)
    r += 1

    for c, h in enumerate(t1_headers, 1):
        hdr(ws21, r, c, h)
    r += 1

    for reg_idx, reg_name in enumerate(sorted_regions, 1):
        alt = reg_idx % 2 == 1
        r_reps = qoq_rep_df[qoq_rep_df["Region"] == reg_name]
        n_terrs = r_reps["Territory"].nunique()
        n_reps = len(r_reps)

        latest_s_chg = reg_q_sales_chg.get(latest_pair, {}).get(reg_name, np.nan)
        latest_cr_chg = reg_q_cr_chg.get(latest_pair, {}).get(reg_name, np.nan)
        r_traj = reg_trajectory.get(reg_name, "Data Insufficient")

        col_c = 1
        dat(ws21, r, col_c, reg_idx, alt=alt, al="center")
        col_c += 1
        datl(ws21, r, col_c, reg_name, alt=alt, bold=True)
        col_c += 1
        dat(ws21, r, col_c, n_terrs, alt=alt, al="center")
        col_c += 1
        dat(ws21, r, col_c, n_reps, alt=alt, al="center")
        col_c += 1

        # Sales columns
        for q in quarters:
            q_s = float(reg_q_sales[q].get(reg_name, 0))
            is_latest = (q == RQ)
            dat(ws21, r, col_c, int(q_s), alt=alt, bold=is_latest)
            col_c += 1

        # Sales change columns
        for q in range(2, RQ + 1):
            pair_k = f"Q{q}oQ{q-1}"
            s_chg_val = reg_q_sales_chg.get(pair_k, {}).get(reg_name, np.nan)
            datn(ws21, r, col_c, s_chg_val, alt=alt, color_code=True, bold=True)
            col_c += 1

        # Collection Rate columns
        for q in quarters:
            q_cr = reg_q_cr[q].get(reg_name, np.nan)
            is_latest = (q == RQ)
            datn(ws21, r, col_c, q_cr, alt=alt, color_code=False, bold=is_latest)
            col_c += 1

        # Collection Rate change columns
        for q in range(2, RQ + 1):
            pair_k = f"Q{q}oQ{q-1}"
            cr_chg_val = reg_q_cr_chg.get(pair_k, {}).get(reg_name, np.nan)
            datn(ws21, r, col_c, cr_chg_val, alt=alt, color_code=True, bold=True)
            col_c += 1

        # Strategic Trajectory
        datl(ws21, r, col_c, r_traj, alt=alt)
        r += 1

    # Total Row for Table 1
    col_c = 1
    tot(ws21, r, col_c, "")
    col_c += 1
    tot(ws21, r, col_c, "GLOBAL TOTAL", left=True)
    col_c += 1
    tot(ws21, r, col_c, qoq_rep_df["Territory"].nunique())
    col_c += 1
    tot(ws21, r, col_c, len(qoq_rep_df))
    col_c += 1

    # Global Sales for each quarter
    for q in quarters:
        tot(ws21, r, col_c, int(g_q_sales[q]))
        col_c += 1

    # Global Sales QoQ changes
    for q in range(2, RQ + 1):
        pair_k = f"Q{q}oQ{q-1}"
        val = g_q_sales_chg.get(pair_k)
        tot(ws21, r, col_c, val if pd.notna(val) else "—", nf="0.0%" if pd.notna(val) else None)
        col_c += 1

    # Global Collection Rates for each quarter
    for q in quarters:
        val = g_q_cr[q]
        tot(ws21, r, col_c, val if pd.notna(val) else "—", nf="0.0%" if pd.notna(val) else None)
        col_c += 1

    # Global Collection Rate QoQ changes
    for q in range(2, RQ + 1):
        pair_k = f"Q{q}oQ{q-1}"
        val = g_q_cr_chg.get(pair_k)
        tot(ws21, r, col_c, val if pd.notna(val) else "—", nf="+0.0%;-0.0%;0.0%" if pd.notna(val) else None)
        col_c += 1

    # Global Trajectory
    tot(ws21, r, col_c, g_trajectory, left=True)
    r += 2

    # ════════════════════════════════════════════════════════════
    # TABLE 2: SALES REP QUARTER-ON-QUARTER PERFORMANCE RANKING
    # ════════════════════════════════════════════════════════════
    sect(ws21, r, 1, "2️⃣  SALES REP QUARTER-ON-QUARTER PERFORMANCE RANKING", num_cols)
    r += 1

    for c, h in enumerate(t2_headers, 1):
        hdr(ws21, r, c, h)
    r += 1

    sort_col = f"Q{latest_q}_Sales"
    qoq_rep_sorted = qoq_rep_df.sort_values(sort_col, ascending=False).reset_index(drop=True)

    for i, row in qoq_rep_sorted.iterrows():
        alt = i % 2 == 1
        bg = C_GOLD if i == 0 else None

        col_c = 1
        dat(ws21, r, col_c, i + 1, alt=alt, al="center", bg=bg)
        col_c += 1
        datl(ws21, r, col_c, row["Rep"], alt=alt, bold=(i == 0), bg=bg)
        col_c += 1
        datl(ws21, r, col_c, row["Region"], alt=alt, bg=bg)
        col_c += 1
        datl(ws21, r, col_c, row["Territory"], alt=alt, bg=bg)
        col_c += 1

        # Sales for each quarter
        for q in quarters:
            rep_q_s = int(row.get(f"Q{q}_Sales", 0))
            is_latest = (q == RQ)
            dat(ws21, r, col_c, rep_q_s, alt=alt, bold=is_latest, bg=bg)
            col_c += 1

        # Sales QoQ changes
        for q in range(2, RQ + 1):
            pair_k = f"Q{q}oQ{q-1}_Sales_Chg"
            val = row.get(pair_k, np.nan)
            datn(ws21, r, col_c, val, alt=alt, color_code=True, bold=True)
            col_c += 1

        # Collection Rates for each quarter
        for q in quarters:
            val = row.get(f"Q{q}_CR", np.nan)
            is_latest = (q == RQ)
            datn(ws21, r, col_c, val, alt=alt, color_code=False, bold=is_latest)
            col_c += 1

        # Collection Rate QoQ changes
        for q in range(2, RQ + 1):
            pair_k = f"Q{q}oQ{q-1}_CR_Chg"
            val = row.get(pair_k, np.nan)
            datn(ws21, r, col_c, val, alt=alt, color_code=True, bold=True)
            col_c += 1

        # Trajectory
        datl(ws21, r, col_c, row.get("Strategic_Trajectory", ""), alt=alt)
        r += 1

    # Total Row for Table 2
    col_c = 1
    tot(ws21, r, col_c, "")
    col_c += 1
    tot(ws21, r, col_c, "GLOBAL TOTAL", left=True)
    col_c += 1
    tot(ws21, r, col_c, "")
    col_c += 1
    tot(ws21, r, col_c, "")
    col_c += 1

    # Global Sales for each quarter
    for q in quarters:
        tot(ws21, r, col_c, int(g_q_sales[q]))
        col_c += 1

    # Global Sales QoQ changes
    for q in range(2, RQ + 1):
        pair_k = f"Q{q}oQ{q-1}"
        val = g_q_sales_chg.get(pair_k)
        tot(ws21, r, col_c, val if pd.notna(val) else "—", nf="0.0%" if pd.notna(val) else None)
        col_c += 1

    # Global Collection Rates for each quarter
    for q in quarters:
        val = g_q_cr[q]
        tot(ws21, r, col_c, val if pd.notna(val) else "—", nf="0.0%" if pd.notna(val) else None)
        col_c += 1

    # Global Collection Rate QoQ changes
    for q in range(2, RQ + 1):
        pair_k = f"Q{q}oQ{q-1}"
        val = g_q_cr_chg.get(pair_k)
        tot(ws21, r, col_c, val if pd.notna(val) else "—", nf="+0.0%;-0.0%;0.0%" if pd.notna(val) else None)
        col_c += 1

    # Global Trajectory
    tot(ws21, r, col_c, g_trajectory, left=True)

    print(f"  ✓ QoQ Performance sheet generated (Q1–Q{latest_q} {RY})")

# ============================================================
# SECTION 7: SAVE OUTPUT WORKBOOK
# ============================================================
# Purpose: Ensures the output directory exists and writes the completely formatted openpyxl
# workbook object (wb) to disk as 'Sales_Report_<Month>_<Year>.xlsx'.
# Mechanics: Calls os.makedirs to safely create output_dir if needed, executes wb.save(),
# and logs a summary of all generated sheet titles to stdout.
# ============================================================

out_filename = f"Sales_Report_{MONTH_NAMES[RM]}_{RY}.xlsx"
out_path = os.path.join(CONFIG["output_dir"], out_filename)
os.makedirs(CONFIG["output_dir"], exist_ok=True)
wb.save(out_path)

print(f"\n✅  Report saved: {out_path}")
print(f"    Sheets: {', '.join(ws.title for ws in wb.worksheets)}")

# ============================================================
# SECTION 8: DASHBOARD DATA EXPORT (dashboard_data.js)
# ============================================================
# Purpose: Exports full hierarchical analytical datasets into a JavaScript payload (dashboard_data.js)
# consumed by interactive web dashboards (e.g. interactive map of Kenya, regional drilldowns).
# Data Structure & Transformation Logic:
# - _safe(v): Sanitizes Python/NumPy scalars, infinities, and NaN values into clean JSON types.
# - _pct(actual, target): Returns ratio (actual / target) rounded to 4 decimals, or None if target is 0.
# - build_dashboard_data(): Compiles nested JSON structure:
#   * Global Meta: report_month, report_year, quarter_label, qtd_months.
#   * Regional Hierarchy: Regions -> Territories -> Sales Reps.
#   * Performance Aggregations: Monthly Actuals/Targets/Achievement %, QTD Actuals/Targets/Achievement %,
#     MoM growth rates, distributor status tallies (total, active, retained, churned, onboarded, reactivated),
#     and Top 5 SKU volume rankings per region and territory.
# - Exports payload as JS file setting constant: `const SALES_DATA = { ... };`.
# ============================================================


def _safe(v):
    """Convert numpy/nan values to plain Python types for JSON."""
    if v is None:
        return None
    try:
        import math

        if math.isnan(float(v)):
            return None
    except (TypeError, ValueError):
        pass
    if hasattr(v, "item"):  # numpy scalar → python scalar
        return v.item()
    return v


def _pct(actual, target):
    """Return achievement as 0-1 float, or None if no target."""
    if target and target > 0:
        return round(actual / target, 4)
    return None


def build_dashboard_data():
    """
    Builds the full nested dictionary that will be written to dashboard_data.js.
    Structure:
        report_month, report_year, quarter_label, qtd_months,
        regions: {
            <RegionName>: {
                monthly:   { target, actual, prior_actual, ach, mom_pct },
                quarterly: { target, actual, ach },
                dealers:   { total, active, retained, churned, onboarded, reactivated },
                top_skus:  [ {sku, volume}, ... ],
                territories: {
                    <TerritoryName>: {
                        monthly:   { target, actual, prior_actual, ach, mom_pct },
                        quarterly: { target, actual, ach },
                        reps:      [ { name, monthly_actual, monthly_target, monthly_ach,
                                       qtd_actual, qtd_target, qtd_ach, tier } ],
                        dealers:   { total, active, retained, churned, onboarded, reactivated },
                        top_skus:  [ {sku, volume}, ... ]
                    }
                }
            }
        }
    """

    dashboard = {
        "report_month": REPORT_LABEL,  # e.g. "March 2026"
        "report_year": int(RY),
        "report_month_n": int(RM),
        "quarter_label": QUARTER_LABEL,  # e.g. "Q1 2026"
        "qtd_months": [MONTH_NAMES[m] for m in QTD_MONTHS],
        "prior_month": PRIOR_LABEL,
        "baseline_label": BASELINE_LABEL,
        "regions": {},
    }

    # ── Per-region then per-territory aggregation ──────────────────────────

    all_regions = sorted(rep_wide_df["Region"].dropna().unique())

    for region in all_regions:
        r_df = rep_wide_df[rep_wide_df["Region"] == region]

        # Monthly totals for region
        r_curr_actual = (
            float(r_df[CURRENT_KEY].sum()) if CURRENT_KEY in r_df.columns else 0.0
        )
        r_curr_target = (
            float(r_df[CURR_T_KEY].sum()) if CURR_T_KEY in r_df.columns else 0.0
        )
        r_prior_actual = (
            float(r_df[PRIOR_KEY].sum()) if PRIOR_KEY in r_df.columns else 0.0
        )
        r_qtd_actual = float(r_df["QTD_Total"].sum())
        r_qtd_target = float(r_df["QTD_Target"].sum())

        r_mom = (
            _pct(r_curr_actual - r_prior_actual, r_prior_actual)
            if r_prior_actual > 0
            else None
        )

        # Dealer stats for region
        r_dealers = dealer_combined[dealer_combined["Region"] == region]
        r_dealer_stats = {
            "total": int(len(r_dealers)),
            "active": int(r_dealers["W_curr"].sum()),
            "retained": int((r_dealers["Status"] == "Retained").sum()),
            "churned": int((r_dealers["Status"] == "Churned").sum()),
            "onboarded": int((r_dealers["Status"] == "Onboarded").sum()),
            "reactivated": int((r_dealers["Status"] == "Reactivated").sum()),
        }

        # Top 5 SKUs for region (QTD volume)
        r_sku = sku_qtd[sku_qtd["Region"] == region].groupby("SKU")["QTD_Vol"].sum()
        r_top_skus = [
            {"sku": str(s), "volume": int(v)}
            for s, v in r_sku.sort_values(ascending=False).head(5).items()
        ]

        # Build territory breakdown
        territories_dict = {}
        all_territories = sorted(r_df["Territory"].dropna().unique())

        for territory in all_territories:
            t_df = r_df[r_df["Territory"] == territory]

            t_curr_actual = (
                float(t_df[CURRENT_KEY].sum()) if CURRENT_KEY in t_df.columns else 0.0
            )
            t_curr_target = (
                float(t_df[CURR_T_KEY].sum()) if CURR_T_KEY in t_df.columns else 0.0
            )
            t_prior_actual = (
                float(t_df[PRIOR_KEY].sum()) if PRIOR_KEY in t_df.columns else 0.0
            )
            t_qtd_actual = float(t_df["QTD_Total"].sum())
            t_qtd_target = float(t_df["QTD_Target"].sum())

            t_mom = (
                _pct(t_curr_actual - t_prior_actual, t_prior_actual)
                if t_prior_actual > 0
                else None
            )

            # Reps in territory
            reps_list = []
            for _, rep_row in t_df.iterrows():
                reps_list.append(
                    {
                        "name": str(rep_row["Rep"]),
                        "monthly_actual": _safe(rep_row.get(CURRENT_KEY, 0)),
                        "monthly_target": _safe(rep_row.get(CURR_T_KEY, 0)),
                        "monthly_ach": _safe(
                            _pct(
                                rep_row.get(CURRENT_KEY, 0), rep_row.get(CURR_T_KEY, 0)
                            )
                        ),
                        "qtd_actual": _safe(rep_row.get("QTD_Total", 0)),
                        "qtd_target": _safe(rep_row.get("QTD_Target", 0)),
                        "qtd_ach": _safe(rep_row.get("QTD_Ach")),
                        "tier": str(rep_row.get("Tier", "MID")),
                    }
                )

            # Dealer stats for territory
            t_dealers = dealer_combined[
                (dealer_combined["Region"] == region)
                & (dealer_combined["Territory"] == territory)
            ]
            t_dealer_stats = {
                "total": int(len(t_dealers)),
                "active": int(t_dealers["W_curr"].sum()),
                "retained": int((t_dealers["Status"] == "Retained").sum()),
                "churned": int((t_dealers["Status"] == "Churned").sum()),
                "onboarded": int((t_dealers["Status"] == "Onboarded").sum()),
                "reactivated": int((t_dealers["Status"] == "Reactivated").sum()),
            }

            # Top 5 SKUs for territory
            t_sku = (
                sku_qtd[
                    (sku_qtd["Region"] == region) & (sku_qtd["Territory"] == territory)
                ]
                .groupby("SKU")["QTD_Vol"]
                .sum()
            )
            t_top_skus = [
                {"sku": str(s), "volume": int(v)}
                for s, v in t_sku.sort_values(ascending=False).head(5).items()
            ]

            territories_dict[territory] = {
                "monthly": {
                    "target": _safe(t_curr_target),
                    "actual": _safe(t_curr_actual),
                    "prior_actual": _safe(t_prior_actual),
                    "ach": _safe(_pct(t_curr_actual, t_curr_target)),
                    "mom_pct": _safe(t_mom),
                },
                "quarterly": {
                    "target": _safe(t_qtd_target),
                    "actual": _safe(t_qtd_actual),
                    "ach": _safe(_pct(t_qtd_actual, t_qtd_target)),
                },
                "reps": reps_list,
                "dealers": t_dealer_stats,
                "top_skus": t_top_skus,
            }

        # Assemble region record
        dashboard["regions"][region] = {
            "monthly": {
                "target": _safe(r_curr_target),
                "actual": _safe(r_curr_actual),
                "prior_actual": _safe(r_prior_actual),
                "ach": _safe(_pct(r_curr_actual, r_curr_target)),
                "mom_pct": _safe(r_mom),
            },
            "quarterly": {
                "target": _safe(r_qtd_target),
                "actual": _safe(r_qtd_actual),
                "ach": _safe(_pct(r_qtd_actual, r_qtd_target)),
            },
            "dealers": r_dealer_stats,
            "top_skus": r_top_skus,
            "territories": territories_dict,
        }

    return dashboard


# ── Write the JS file ──────────────────────────────────────────────────────────

dashboard_dir = CONFIG.get("dashboard_dir", CONFIG["output_dir"])
os.makedirs(dashboard_dir, exist_ok=True)

dashboard_payload = build_dashboard_data()
js_content = (
    "// Auto-generated by monthly_report_proper.py — do not edit manually\n"
    "// Re-run the Python script each month to refresh this data\n\n"
    "const SALES_DATA = "
    + json.dumps(dashboard_payload, indent=2, ensure_ascii=False)
    + ";\n"
)

dashboard_js_path = os.path.join(dashboard_dir, "dashboard_data.js")
with open(dashboard_js_path, "w", encoding="utf-8") as f:
    f.write(js_content)

print(f"\n✅  Dashboard data exported: {dashboard_js_path}")
print(f"    Regions included: {', '.join(dashboard_payload['regions'].keys())}")
total_territories = sum(
    len(v["territories"]) for v in dashboard_payload["regions"].values()
)
print(f"    Total territories: {total_territories}")

# ============================================================
# SECTION 9: PPTX MANAGEMENT PRESENTATION GENERATOR
# ============================================================
# Purpose: Automatically builds a widescreen (16:9) executive PowerPoint deck
# ('Sales_Presentation_<Month>_<Year>.pptx') for management and board reviews.
# Slide Deck Composition & Presentation Architecture:
# - Slide 1:  Title Slide (Dark Navy theme, report period, subtitle).
# - Slide 2:  Executive Overview KPI Cards (Total QTD Volume, Target, Achievement %, MoM Growth, Active Dealers).
# - Slide 3:  Quarterly Target Pacing (Stacked/Clustered Column charts of monthly progression vs target).
# - Slide 4:  MoM Volume Trends (Line chart across all historical months).
# - Slide 5:  QTD Pacing by Rep (Horizontal bar chart & achievement table).
# - Slide 6:  Rep Rankings (Top 10 volume leaders + Performance Tier key cards).
# - Slide 7:  SKU Analysis (Pie chart of top product share + SKU speed classification table).
# - Slide 8:  Regional Performance (Clustered column chart comparing current vs prior month volume).
# - Slide 9:  Distributor Health (Stacked column chart of Active/Onboarded/Churned distributors per rep).
# - Slide 10: Coverage Analysis (Territory penetration % and reactivation target table).
# - Slide 11: Sales Force Analysis (Rep efficiency score, vol per active dealer, retention rate, utilization %).
# - Slide 12: SKU Insights by Region (Matplotlib regional SKU heatmap image rendering).
# - Slide 13: Growth Diagnostics (Matplotlib horizontal waterfall chart of top contributors & detractors).
# - Quarter Close Slides (Conditional on IS_QUARTER_END):
#   * QC Slide 1A: Rep Performance Graph Across All Reps (Full-width clustered column chart & summary cards).
#   * QC Slide 1B: Rep Rankings & Achievement (Side-by-side tables covering all reps with QvQ growth).
#   * QC Slide 2: Regional & Global Volume Trends (Month-by-month progression across quarter & regional share).
#   * QC Slide 3: Sales & Collections per Region & Globally (Revenue realization, collection rate %, and aged AR).
#   * QC Slide 4: Global & Regional SKU Performance (Top product volumes, velocity speed, & regional matrix).
# - Annual / Half-Year Performance Slides (Conditional on IS_ANNUAL_REVIEW: generated at Half Year RM=6 and Full Year RM=12 only):
#   * Annual Slide 1A: Rep Performance Graph Across All Reps (Full-width YTD volume vs target chart & summary cards).
#   * Annual Slide 1B: Rep Rankings & Achievement (Side-by-side tables covering all reps with achievement tiers).
#   * Annual Slide 2: Regional & Global Volume Trends (Monthly trajectory across period, run-rates, & peak months).
#   * Annual Slide 3: Sales & Collections per Region & Globally (YTD sales vs collections, realization %, & AR).
#   * Annual Slide 4: Global & Regional SKU Performance (Cumulative product volumes, speed, & regional footprint).
# - Collections Overview Slides:
#   * Slide 14A: Sales vs Collections Graph Across All Reps (Full-width clustered column chart & summary cards).
#   * Slide 14B: Rep Collections Performance (Side-by-side tables covering all reps with collection rates & aged AR).
#   * Slide 15-17: MoM Collections Trends, Collections Action Plan, & Suggested Collection Targets.
# - Final Slide: Key Takeaways & Recommendations (Dynamic 3-column layout highlighting Risks, Opportunities, Actions).
# Matplotlib Graphics Integration:
# - Matplotlib figures (heatmap, contributor/detractor waterfall) are rendered headlessly ('Agg'), exported to
#   temporary PNG files, inserted as high-DPI slide pictures via slide.shapes.add_picture(), and safely removed.
# ============================================================

if not HAS_PPTX:
    print("\n⚠️  python-pptx not installed — skipping PPTX presentation.")
    print("    Install with: pip install python-pptx matplotlib")
else:
    print("\n── Generating PPTX Management Presentation ──────────────")

    # ── PPTX Constants ─────────────────────────────────────────
    NAVY = RGBColor(0x1F, 0x38, 0x64)
    BLUE = RGBColor(0x2E, 0x75, 0xB6)
    LBLUE = RGBColor(0xBD, 0xD7, 0xEE)
    WHITE = RGBColor(0xFF, 0xFF, 0xFF)
    BLACK = RGBColor(0x00, 0x00, 0x00)
    DKGRAY = RGBColor(0x40, 0x40, 0x40)
    LTGRAY = RGBColor(0xF2, 0xF2, 0xF2)
    GREEN = RGBColor(0x2D, 0x8A, 0x4E)
    RED = RGBColor(0xC0, 0x39, 0x2B)
    GOLD = RGBColor(0xD4, 0xA0, 0x1E)
    TEAL = RGBColor(0x17, 0xA5, 0x89)

    TIER_COLORS = {
        "HIGH": RGBColor(0x2D, 0x8A, 0x4E),
        "MID":  RGBColor(0xD4, 0xA0, 0x1E),
        "LOW":  RGBColor(0xC0, 0x39, 0x2B),
    }

    SLIDE_W = Inches(13.333)
    SLIDE_H = Inches(7.5)

    prs = Presentation()
    prs.slide_width = SLIDE_W
    prs.slide_height = SLIDE_H

    def _resolve_logo_info():
        candidates = []
        if CONFIG.get("logo_path"):
            candidates.append(CONFIG["logo_path"])
        script_dir = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else os.getcwd()
        candidates.extend([
            os.path.join(script_dir, "assets", "rv-brewing-logo.png"),
            os.path.join(script_dir, "..", "web-dashboard", "public", "rv-brewing-logo.png"),
        ])
        for p in candidates:
            if p and os.path.exists(p):
                aspect = 191.0 / 183.0
                try:
                    from PIL import Image
                    with Image.open(p) as im:
                        w, h = im.size
                        if h > 0:
                            aspect = w / float(h)
                except Exception:
                    pass
                return p, aspect
        return None, 1.0

    LOGO_PATH, LOGO_ASPECT = _resolve_logo_info()

    # ── Helper: blank slide ────────────────────────────────────
    def add_blank_slide():
        """Add a blank slide (layout index 6 = blank)."""
        layout = prs.slide_layouts[6]
        return prs.slides.add_slide(layout)

    # ── Helper: add footer to every slide ──────────────────────
    def add_footer(slide, slide_num=None):
        """Add CONFIDENTIAL footer and slide number."""
        # Footer text
        left = Inches(0.5)
        top = Inches(7.0)
        width = Inches(5)
        height = Inches(0.35)
        txBox = slide.shapes.add_textbox(left, top, width, height)
        tf = txBox.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        p.text = f"{REPORT_LABEL}  |  CONFIDENTIAL"
        p.font.size = Pt(8)
        p.font.color.rgb = RGBColor(0x99, 0x99, 0x99)
        p.font.name = "Arial"

        # Slide number
        if slide_num is not None:
            left2 = Inches(12.0)
            txBox2 = slide.shapes.add_textbox(left2, top, Inches(1), height)
            tf2 = txBox2.text_frame
            p2 = tf2.paragraphs[0]
            p2.text = str(slide_num)
            p2.font.size = Pt(8)
            p2.font.color.rgb = RGBColor(0x99, 0x99, 0x99)
            p2.font.name = "Arial"
            p2.alignment = PP_ALIGN.RIGHT

    # ── Helper: section title bar ──────────────────────────────
    def add_title_bar(slide, title_text, subtitle_text=None):
        """Add a navy title bar at the top of a content slide."""
        # Navy bar
        left = Inches(0)
        top = Inches(0)
        width = SLIDE_W
        height = Inches(1.1)
        shape = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, left, top, width, height)
        shape.fill.solid()
        shape.fill.fore_color.rgb = NAVY
        shape.line.fill.background()

        # Title text
        txBox = slide.shapes.add_textbox(Inches(0.6), Inches(0.15), Inches(11), Inches(0.5))
        tf = txBox.text_frame
        p = tf.paragraphs[0]
        p.text = title_text
        p.font.size = Pt(24)
        p.font.color.rgb = WHITE
        p.font.name = "Arial"
        p.font.bold = True

        # Subtitle
        if subtitle_text:
            txBox2 = slide.shapes.add_textbox(Inches(0.6), Inches(0.65), Inches(11), Inches(0.35))
            tf2 = txBox2.text_frame
            p2 = tf2.paragraphs[0]
            p2.text = subtitle_text
            p2.font.size = Pt(12)
            p2.font.color.rgb = LBLUE
            p2.font.name = "Arial"

        # Company logo inside top navy bar on the right
        if LOGO_PATH:
            logo_h = Inches(0.86)
            logo_w = int(logo_h * LOGO_ASPECT)
            logo_left = SLIDE_W - logo_w - Inches(0.35)
            logo_top = int((Inches(1.1) - logo_h) / 2)
            slide.shapes.add_picture(LOGO_PATH, logo_left, logo_top, height=logo_h)

    # ── Helper: add a text box ─────────────────────────────────
    def add_text_box(slide, left, top, width, height, text, font_size=12,
                     bold=False, color=BLACK, alignment=PP_ALIGN.LEFT, font_name="Arial"):
        txBox = slide.shapes.add_textbox(left, top, width, height)
        tf = txBox.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        p.text = text
        p.font.size = Pt(font_size)
        p.font.color.rgb = color
        p.font.name = font_name
        p.font.bold = bold
        p.alignment = alignment
        return txBox

    # ── Helper: KPI card ───────────────────────────────────────
    def add_kpi_card(slide, left, top, width, height, label, value, status_color,
                     detail_text=None, val_font_size=None):
        """Add a KPI card with traffic-light indicator."""
        # Card background
        card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width, height)
        card.fill.solid()
        card.fill.fore_color.rgb = RGBColor(0xFA, 0xFA, 0xFA)
        card.line.color.rgb = RGBColor(0xE0, 0xE0, 0xE0)
        card.line.width = Pt(1)

        # Status indicator circle
        circle_size = Inches(0.22)
        circle_left = left + Inches(0.18)
        circle_top = top + Inches(0.18)
        circle = slide.shapes.add_shape(MSO_SHAPE.OVAL, circle_left, circle_top, circle_size, circle_size)
        circle.fill.solid()
        circle.fill.fore_color.rgb = status_color
        circle.line.fill.background()

        # Label
        add_text_box(slide, left + Inches(0.48), top + Inches(0.08), width - Inches(0.55),
                     Inches(0.32), label, font_size=9.5, color=DKGRAY)

        # Value
        val_str = str(value)
        if val_font_size is None:
            if len(val_str) > 10:
                val_font_size = 15
            elif len(val_str) > 7:
                val_font_size = 18
            else:
                val_font_size = 21

        add_text_box(slide, left + Inches(0.18), top + Inches(0.44), width - Inches(0.36),
                     Inches(0.42), val_str, font_size=val_font_size, bold=True, color=NAVY)

        # Detail
        if detail_text:
            add_text_box(slide, left + Inches(0.18), top + Inches(0.86), width - Inches(0.36),
                         Inches(0.3), detail_text, font_size=8.5, color=DKGRAY)

    # ── Helper: format number ──────────────────────────────────
    def fmt_num(v, decimals=0):
        if v is None or (isinstance(v, float) and np.isnan(v)):
            return "N/A"
        if decimals == 0:
            return f"{int(v):,}"
        return f"{v:,.{decimals}f}"

    def fmt_pct(v):
        if v is None or (isinstance(v, float) and np.isnan(v)):
            return "N/A"
        return f"{v * 100:.1f}%"

    def pct_color(v, invert=False):
        """Return green/red/gold based on value sign."""
        if v is None or (isinstance(v, float) and np.isnan(v)):
            return DKGRAY
        threshold = 0
        if invert:
            return RED if v > threshold else (GREEN if v < threshold else GOLD)
        return GREEN if v > threshold else (RED if v < threshold else GOLD)

    # ── Helper: build table on slide ───────────────────────────
    def add_table(slide, left, top, width, height, data, col_widths=None, header_color=NAVY):
        """
        data: list of lists. First row = headers.
        Returns the table shape.
        """
        rows = len(data)
        cols = len(data[0]) if data else 0
        if rows == 0 or cols == 0:
            return None
        table_shape = slide.shapes.add_table(rows, cols, left, top, width, height)
        table = table_shape.table

        # Set column widths
        if col_widths:
            for i, w in enumerate(col_widths):
                if i < cols:
                    table.columns[i].width = w

        for r_idx, row in enumerate(data):
            for c_idx, val in enumerate(row):
                cell = table.cell(r_idx, c_idx)
                cell.text = str(val) if val is not None else ""

                # Style
                for paragraph in cell.text_frame.paragraphs:
                    paragraph.font.size = Pt(9)
                    paragraph.font.name = "Arial"
                    if r_idx == 0:
                        paragraph.font.bold = True
                        paragraph.font.color.rgb = WHITE
                        paragraph.alignment = PP_ALIGN.CENTER
                    else:
                        paragraph.alignment = PP_ALIGN.CENTER

                # Header row fill
                if r_idx == 0:
                    cell.fill.solid()
                    cell.fill.fore_color.rgb = header_color
                else:
                    cell.fill.solid()
                    if r_idx % 2 == 0:
                        cell.fill.fore_color.rgb = RGBColor(0xF2, 0xF2, 0xF2)
                    else:
                        cell.fill.fore_color.rgb = WHITE

                # Vertical alignment
                cell.vertical_anchor = MSO_ANCHOR.MIDDLE

        return table_shape

    slide_num = 0

    # ════════════════════════════════════════════════════════════
    # SLIDE 1: TITLE SLIDE
    # ════════════════════════════════════════════════════════════
    slide_num += 1
    sl = add_blank_slide()

    # Full navy background
    bg_shape = sl.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), SLIDE_W, SLIDE_H)
    bg_shape.fill.solid()
    bg_shape.fill.fore_color.rgb = NAVY
    bg_shape.line.fill.background()

    cover_text_left = (SLIDE_W - Inches(10)) // 2

    # Blue accent strip
    strip = sl.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(3.30), SLIDE_W, Inches(0.06))
    strip.fill.solid()
    strip.fill.fore_color.rgb = BLUE
    strip.line.fill.background()

    # Company logo centered near top (replaces "RV BREWING" text)
    if LOGO_PATH:
        cover_logo_h = Inches(1.65)
        cover_logo_w = int(cover_logo_h * LOGO_ASPECT)
        cover_logo_left = int((SLIDE_W - cover_logo_w) / 2)
        sl.shapes.add_picture(LOGO_PATH, cover_logo_left, Inches(0.45), height=cover_logo_h)
    else:
        add_text_box(sl, cover_text_left, Inches(1.5), Inches(10), Inches(0.6),
                     "RV BREWING", font_size=16, color=LBLUE, bold=True,
                     alignment=PP_ALIGN.CENTER)

    # Title
    add_text_box(sl, cover_text_left, Inches(2.35), Inches(10), Inches(0.8),
                 "SALES PERFORMANCE REPORT", font_size=36, bold=True,
                 color=WHITE, alignment=PP_ALIGN.CENTER)

    # Subtitle
    add_text_box(sl, cover_text_left, Inches(3.55), Inches(10), Inches(0.5),
                 f"{REPORT_LABEL}  •  {QUARTER_LABEL}", font_size=20,
                 color=LBLUE, alignment=PP_ALIGN.CENTER)

    # Metadata
    add_text_box(sl, cover_text_left, Inches(4.55), Inches(10), Inches(0.4),
                 f"QTD Coverage: {QTD_LABEL}", font_size=12,
                 color=RGBColor(0x88, 0xAA, 0xCC), alignment=PP_ALIGN.CENTER)

    add_text_box(sl, cover_text_left, Inches(5.05), Inches(10), Inches(0.4),
                 f"Generated: {datetime.now().strftime('%d %B %Y')}",
                 font_size=11, color=RGBColor(0x88, 0xAA, 0xCC),
                 alignment=PP_ALIGN.CENTER)

    # Confidential
    add_text_box(sl, cover_text_left, Inches(6.30), Inches(10), Inches(0.3),
                 "CONFIDENTIAL — FOR INTERNAL USE ONLY", font_size=10,
                 color=RGBColor(0x66, 0x88, 0xAA), alignment=PP_ALIGN.CENTER)

    add_footer(sl)
    print("  ✓ Slide 1: Title")

    # ════════════════════════════════════════════════════════════
    # SLIDE 2: EXECUTIVE SUMMARY
    # ════════════════════════════════════════════════════════════
    slide_num += 1
    sl = add_blank_slide()
    add_title_bar(sl, "Executive Summary", f"Key Performance Indicators — {REPORT_LABEL}")

    # Compute KPIs
    total_volume_curr = float(rep_wide_df[CURRENT_KEY].sum()) if CURRENT_KEY in rep_wide_df.columns else 0
    total_volume_prior = float(rep_wide_df[PRIOR_KEY].sum()) if PRIOR_KEY in rep_wide_df.columns else 0
    mom_growth = pct_change(total_volume_curr, total_volume_prior) if total_volume_prior > 0 else 0
    total_qtd = float(rep_wide_df["QTD_Total"].sum())
    total_qtd_target = float(rep_wide_df["QTD_Target"].sum())
    qtd_ach = (total_qtd / total_qtd_target) if total_qtd_target > 0 else 0
    n_active_reps = len(active_reps)
    n_active_dists = int(dealer_combined["W_curr"].sum())
    n_prev_dists = int(dealer_combined["W_prev"].sum())
    dist_net_change = n_active_dists - n_prev_dists
    n_churned = int((dealer_combined["Status"] == "Churned").sum())
    n_onboarded = int((dealer_combined["Status"] == "Onboarded").sum())
    n_reactivated = int((dealer_combined["Status"] == "Reactivated").sum())

    # Collections KPIs
    has_collections = len(collections_raw) > 0 and "collections_qtd_rep" in globals()
    if has_collections:
        total_qtd_sales = float(collections_qtd_rep["Sales"].sum())
        total_qtd_coll = float(collections_qtd_rep["Collections"].sum())
        qtd_coll_rate = (total_qtd_coll / total_qtd_sales) if total_qtd_sales > 0 else 0

        curr_coll_data = collections_by_rep_month[
            (collections_by_rep_month["Year"] == RY)
            & (collections_by_rep_month["Month"] == RM)
        ]
        total_curr_sales = float(curr_coll_data["Sales"].sum())
        total_curr_coll = float(curr_coll_data["Collections"].sum())
        curr_coll_rate = (total_curr_coll / total_curr_sales) if total_curr_sales > 0 else 0

        prior_coll_data = collections_by_rep_month[
            (collections_by_rep_month["Year"] == PRIOR_Y)
            & (collections_by_rep_month["Month"] == PRIOR_M)
        ]
        total_prior_sales = float(prior_coll_data["Sales"].sum())
        total_prior_coll = float(prior_coll_data["Collections"].sum())
        prior_coll_rate = (total_prior_coll / total_prior_sales) if total_prior_sales > 0 else 0

        mom_coll_rate_chg = (curr_coll_rate - prior_coll_rate) if total_prior_sales > 0 else np.nan

    if has_collections:
        card_h = Inches(1.22)
        card_w_4 = Inches(2.8)
        gap_4 = Inches(0.28)
        left_4 = Inches(0.69)

        # Row 1: Volume & Targets
        r1_top = Inches(1.28)
        vol_status = GREEN if total_volume_curr >= total_volume_prior else RED
        add_kpi_card(sl, left_4, r1_top, card_w_4, card_h,
                     f"Monthly Volume ({MONTH_SHORT[RM]})", fmt_num(total_volume_curr),
                     vol_status, f"Prior: {fmt_num(total_volume_prior)}")

        mom_status = GREEN if mom_growth > 0 else (RED if mom_growth < -0.05 else GOLD)
        add_kpi_card(sl, left_4 + card_w_4 + gap_4, r1_top, card_w_4, card_h,
                     "MoM Growth", fmt_pct(mom_growth),
                     mom_status, f"{MONTH_SHORT[RM]} vs {MONTH_SHORT[PRIOR_M]}")

        add_kpi_card(sl, left_4 + 2 * (card_w_4 + gap_4), r1_top, card_w_4, card_h,
                     "QTD Volume", fmt_num(total_qtd),
                     BLUE, f"{QUARTER_LABEL} to date")

        qtd_status = GREEN if qtd_ach >= 0.9 else (GOLD if qtd_ach >= 0.7 else RED)
        add_kpi_card(sl, left_4 + 3 * (card_w_4 + gap_4), r1_top, card_w_4, card_h,
                     "QTD Achievement", fmt_pct(qtd_ach),
                     qtd_status, f"Target: {fmt_num(total_qtd_target)}")

        # Row 2: Sales Force & Distribution
        r2_top = Inches(2.62)
        add_kpi_card(sl, left_4, r2_top, card_w_4, card_h,
                     "Active Sales Reps", str(n_active_reps),
                     BLUE, "With QTD volume > 0")

        dist_status = GREEN if dist_net_change >= 0 else RED
        add_kpi_card(sl, left_4 + card_w_4 + gap_4, r2_top, card_w_4, card_h,
                     "Active Distributors", str(n_active_dists),
                     dist_status, f"Prior Window: {n_prev_dists}")

        net_label = f"+{dist_net_change}" if dist_net_change >= 0 else str(dist_net_change)
        add_kpi_card(sl, left_4 + 2 * (card_w_4 + gap_4), r2_top, card_w_4, card_h,
                     "Distributor Net Change", net_label,
                     dist_status, f"Onboarded: {n_onboarded} | Churned: {n_churned}")

        add_kpi_card(sl, left_4 + 3 * (card_w_4 + gap_4), r2_top, card_w_4, card_h,
                     "Reactivated Distributors", str(n_reactivated),
                     TEAL, "Previously inactive, now active")

        # Row 3: Collections Performance (5 cards)
        r3_top = Inches(3.96)
        card_w_5 = Inches(2.22)
        gap_5 = Inches(0.23)
        left_5 = Inches(0.69)

        add_kpi_card(sl, left_5, r3_top, card_w_5, card_h,
                     "Global QTD Collections", fmt_num(total_qtd_coll),
                     TEAL, f"Sales: {fmt_num(total_qtd_sales)}")

        add_kpi_card(sl, left_5 + card_w_5 + gap_5, r3_top, card_w_5, card_h,
                     f"{MONTH_SHORT[RM]} Collections", fmt_num(total_curr_coll),
                     TEAL, f"Sales: {fmt_num(total_curr_sales)}")

        coll_status = GREEN if qtd_coll_rate >= 0.85 else (GOLD if qtd_coll_rate >= 0.70 else RED)
        add_kpi_card(sl, left_5 + 2 * (card_w_5 + gap_5), r3_top, card_w_5, card_h,
                     "QTD Collection Rate", fmt_pct(qtd_coll_rate),
                     coll_status, "Target: ≥ 85%")

        curr_coll_status = GREEN if curr_coll_rate >= 0.85 else (GOLD if curr_coll_rate >= 0.70 else RED)
        add_kpi_card(sl, left_5 + 3 * (card_w_5 + gap_5), r3_top, card_w_5, card_h,
                     f"{MONTH_SHORT[RM]} Collection Rate", fmt_pct(curr_coll_rate),
                     curr_coll_status, f"Prior: {fmt_pct(prior_coll_rate)}")

        mom_rate_status = (
            GREEN if (not np.isnan(mom_coll_rate_chg) and mom_coll_rate_chg >= 0)
            else (RED if (not np.isnan(mom_coll_rate_chg) and mom_coll_rate_chg < -0.02) else GOLD)
        )
        rate_chg_lbl = f"{mom_coll_rate_chg:+.1%}" if not np.isnan(mom_coll_rate_chg) else "N/A"
        add_kpi_card(sl, left_5 + 4 * (card_w_5 + gap_5), r3_top, card_w_5, card_h,
                     "MoM Rate Change", rate_chg_lbl,
                     mom_rate_status, f"{MONTH_SHORT[PRIOR_M]}: {fmt_pct(prior_coll_rate)}")

        narrative_top = Inches(5.34)
    else:
        # Fallback 2-row layout if no collections data
        card_w = Inches(2.8)
        card_h = Inches(1.4)
        card_gap = Inches(0.3)
        row1_top = Inches(1.5)
        start_left = Inches(0.6)

        vol_status = GREEN if total_volume_curr >= total_volume_prior else RED
        add_kpi_card(sl, start_left, row1_top, card_w, card_h,
                     f"Monthly Volume ({MONTH_SHORT[RM]})", fmt_num(total_volume_curr),
                     vol_status, f"Prior: {fmt_num(total_volume_prior)}")

        mom_status = GREEN if mom_growth > 0 else (RED if mom_growth < -0.05 else GOLD)
        add_kpi_card(sl, start_left + card_w + card_gap, row1_top, card_w, card_h,
                     "MoM Growth", fmt_pct(mom_growth),
                     mom_status, f"{MONTH_SHORT[RM]} vs {MONTH_SHORT[PRIOR_M]}")

        qtd_status = GREEN if qtd_ach >= 0.9 else (GOLD if qtd_ach >= 0.7 else RED)
        add_kpi_card(sl, start_left + 2 * (card_w + card_gap), row1_top, card_w, card_h,
                     "QTD Achievement", fmt_pct(qtd_ach),
                     qtd_status, f"Target: {fmt_num(total_qtd_target)}")

        add_kpi_card(sl, start_left + 3 * (card_w + card_gap), row1_top, card_w, card_h,
                     "Active Sales Reps", str(n_active_reps),
                     BLUE, "With QTD volume > 0")

        row2_top = Inches(3.2)
        dist_status = GREEN if dist_net_change >= 0 else RED
        add_kpi_card(sl, start_left, row2_top, card_w, card_h,
                     "Active Distributors", str(n_active_dists),
                     dist_status, f"Prior Window: {n_prev_dists}")

        net_label = f"+{dist_net_change}" if dist_net_change >= 0 else str(dist_net_change)
        add_kpi_card(sl, start_left + card_w + card_gap, row2_top, card_w, card_h,
                     "Distributor Net Change", net_label,
                     dist_status, f"Onboarded: {n_onboarded} | Churned: {n_churned}")

        add_kpi_card(sl, start_left + 2 * (card_w + card_gap), row2_top, card_w, card_h,
                     "QTD Volume", fmt_num(total_qtd),
                     BLUE, f"{QUARTER_LABEL} to date")

        add_kpi_card(sl, start_left + 3 * (card_w + card_gap), row2_top, card_w, card_h,
                     "Reactivated Distributors", str(n_reactivated),
                     TEAL, "Previously inactive, now active")

        narrative_top = Inches(5.0)

    # Summary narrative
    narrative_parts = []
    if mom_growth > 0.05:
        narrative_parts.append(f"Strong month — volume grew {fmt_pct(mom_growth)} MoM.")
    elif mom_growth > 0:
        narrative_parts.append(f"Modest growth of {fmt_pct(mom_growth)} MoM.")
    elif mom_growth < -0.05:
        narrative_parts.append(f"Volume declined {fmt_pct(abs(mom_growth))} MoM — requires attention.")
    else:
        narrative_parts.append("Volume roughly flat month-on-month.")

    if dist_net_change > 0:
        narrative_parts.append(f"Distributor base expanded by {dist_net_change}.")
    elif dist_net_change < 0:
        narrative_parts.append(f"Net loss of {abs(dist_net_change)} distributors — churn outpacing onboarding.")

    if qtd_ach >= 0.9:
        narrative_parts.append(f"QTD on track at {fmt_pct(qtd_ach)} of target.")
    elif qtd_ach >= 0.7:
        narrative_parts.append(f"QTD pacing at {fmt_pct(qtd_ach)} — needs push to close gap.")
    else:
        narrative_parts.append(f"QTD behind at {fmt_pct(qtd_ach)} — immediate action required.")

    if has_collections and total_qtd_sales > 0:
        if qtd_coll_rate >= 0.85:
            narrative_parts.append(f"Collections discipline remains strong with a QTD recovery rate of {fmt_pct(qtd_coll_rate)} ({fmt_num(total_qtd_coll)} collected).")
        else:
            narrative_parts.append(f"Collections pacing behind at {fmt_pct(qtd_coll_rate)} — recovery push required.")

    narrative = "  ".join(narrative_parts)
    add_text_box(sl, Inches(0.69), narrative_top, Inches(12.0), Inches(1.35),
                 narrative, font_size=10.5, color=DKGRAY)

    add_footer(sl, slide_num)
    print("  ✓ Slide 2: Executive Summary")

    # ════════════════════════════════════════════════════════════
    # SLIDE 3: MONTHLY SNAPSHOT (current vs prior by rep)
    # ════════════════════════════════════════════════════════════
    slide_num += 1
    sl = add_blank_slide()
    add_title_bar(sl, "Monthly Snapshot",
                  f"{MONTH_NAMES[RM]} vs {MONTH_NAMES[PRIOR_M]} — Volume by Sales Rep")

    # Prepare data
    snap_df = active_reps[["Rep", CURRENT_KEY, PRIOR_KEY]].copy() if PRIOR_KEY in active_reps.columns else active_reps[["Rep", CURRENT_KEY]].copy()
    if PRIOR_KEY not in snap_df.columns:
        snap_df[PRIOR_KEY] = 0
    snap_df = snap_df.sort_values(CURRENT_KEY, ascending=False).reset_index(drop=True)

    chart_data = CategoryChartData()
    chart_data.categories = [str(r) for r in snap_df["Rep"].tolist()]
    chart_data.add_series(MONTH_SHORT[RM], [float(v) for v in snap_df[CURRENT_KEY].tolist()])
    chart_data.add_series(MONTH_SHORT[PRIOR_M], [float(v) for v in snap_df[PRIOR_KEY].tolist()])

    chart_frame = sl.shapes.add_chart(
        XL_CHART_TYPE.COLUMN_CLUSTERED, Inches(0.5), Inches(1.3),
        Inches(12.3), Inches(5.2), chart_data
    )
    chart = chart_frame.chart
    chart.has_legend = True
    chart.legend.position = XL_LEGEND_POSITION.BOTTOM
    chart.legend.include_in_layout = False
    chart.legend.font.size = Pt(9)
    chart.legend.font.name = "Arial"

    # Style series
    plot = chart.plots[0]
    plot.gap_width = 80
    series_curr = plot.series[0]
    series_prior = plot.series[1]
    series_curr.format.fill.solid()
    series_curr.format.fill.fore_color.rgb = BLUE
    series_prior.format.fill.solid()
    series_prior.format.fill.fore_color.rgb = RGBColor(0xBD, 0xD7, 0xEE)

    # Category axis
    cat_axis = chart.category_axis
    cat_axis.tick_labels.font.size = Pt(8)
    cat_axis.tick_labels.font.name = "Arial"
    val_axis = chart.value_axis
    val_axis.tick_labels.font.size = Pt(8)
    val_axis.tick_labels.font.name = "Arial"
    val_axis.tick_labels.number_format = "#,##0"

    # Callout: top gainer and biggest drop
    if len(snap_df) > 0 and PRIOR_KEY in snap_df.columns:
        snap_df["Change"] = snap_df[CURRENT_KEY] - snap_df[PRIOR_KEY]
        top_gainer = snap_df.loc[snap_df["Change"].idxmax()]
        biggest_drop = snap_df.loc[snap_df["Change"].idxmin()]

        callout = f"▲ Top Gainer: {top_gainer['Rep']} (+{fmt_num(top_gainer['Change'])})"
        if biggest_drop["Change"] < 0:
            callout += f"    ▼ Biggest Drop: {biggest_drop['Rep']} ({fmt_num(biggest_drop['Change'])})"
        add_text_box(sl, Inches(0.5), Inches(6.6), Inches(12), Inches(0.4),
                     callout, font_size=10, color=DKGRAY)

    add_footer(sl, slide_num)
    print("  ✓ Slide 3: Monthly Snapshot")

    # ════════════════════════════════════════════════════════════
    # SLIDE 4: MoM TRENDS (line chart of monthly totals)
    # ════════════════════════════════════════════════════════════
    slide_num += 1
    sl = add_blank_slide()
    add_title_bar(sl, "Month-on-Month Volume Trends",
                  "Total volume across all available months")

    # Build monthly totals from rep_raw
    monthly_totals = (
        rep_raw.groupby(["Year", "Month"])["Actual"]
        .sum()
        .reset_index()
        .sort_values(["Year", "Month"])
    )
    # Keep last 12 months max
    monthly_totals = monthly_totals.tail(12)

    if len(monthly_totals) > 0:
        chart_data = CategoryChartData()
        chart_data.categories = [
            f"{MONTH_SHORT.get(int(r['Month']), '?')} {int(r['Year'])}"
            for _, r in monthly_totals.iterrows()
        ]
        chart_data.add_series("Volume", [float(v) for v in monthly_totals["Actual"].tolist()])

        chart_frame = sl.shapes.add_chart(
            XL_CHART_TYPE.LINE_MARKERS, Inches(0.5), Inches(1.3),
            Inches(12.3), Inches(5.5), chart_data
        )
        chart = chart_frame.chart
        chart.has_legend = False

        # Style
        series = chart.plots[0].series[0]
        series.format.line.color.rgb = BLUE
        series.format.line.width = Pt(2.5)
        series.marker.style = 8  # XL_MARKER_TYPE.CIRCLE
        series.marker.size = 8
        series.marker.format.fill.solid()
        series.marker.format.fill.fore_color.rgb = NAVY

        # Data labels
        series.has_data_labels = True
        series.data_labels.font.size = Pt(8)
        series.data_labels.font.name = "Arial"
        series.data_labels.number_format = "#,##0"
        series.data_labels.position = XL_LABEL_POSITION.ABOVE

        cat_axis = chart.category_axis
        cat_axis.tick_labels.font.size = Pt(8)
        cat_axis.tick_labels.font.name = "Arial"
        val_axis = chart.value_axis
        val_axis.tick_labels.font.size = Pt(8)
        val_axis.tick_labels.font.name = "Arial"
        val_axis.tick_labels.number_format = "#,##0"

    add_footer(sl, slide_num)
    print("  ✓ Slide 4: MoM Trends")

    # ════════════════════════════════════════════════════════════
    # SLIDE 5: QTD PACING
    # ════════════════════════════════════════════════════════════
    slide_num += 1
    sl = add_blank_slide()
    add_title_bar(sl, "QTD Pacing",
                  f"{QUARTER_LABEL} Achievement vs Target")

    # Prepare data: all reps with QTD achievement
    pace_df = active_reps[["Rep", "QTD_Total", "QTD_Target", "QTD_Ach", "Tier"]].copy()
    pace_df = pace_df.sort_values("QTD_Ach", ascending=True).reset_index(drop=True)

    chart_data = CategoryChartData()
    chart_data.categories = [str(r) for r in pace_df["Rep"].tolist()]
    chart_data.add_series("Achievement %", [float(v * 100) if not np.isnan(v) else 0 for v in pace_df["QTD_Ach"].tolist()])

    chart_frame = sl.shapes.add_chart(
        XL_CHART_TYPE.BAR_CLUSTERED, Inches(0.5), Inches(1.3),
        Inches(8.5), Inches(5.5), chart_data
    )
    chart = chart_frame.chart
    chart.has_legend = False

    series = chart.plots[0].series[0]
    series.format.fill.solid()
    series.format.fill.fore_color.rgb = BLUE

    # Data labels
    series.has_data_labels = True
    series.data_labels.font.size = Pt(8)
    series.data_labels.font.name = "Arial"
    series.data_labels.number_format = "0.0\"%\""

    cat_axis = chart.category_axis
    cat_axis.tick_labels.font.size = Pt(8)
    cat_axis.tick_labels.font.name = "Arial"
    val_axis = chart.value_axis
    val_axis.tick_labels.font.size = Pt(8)
    val_axis.tick_labels.font.name = "Arial"
    val_axis.tick_labels.number_format = "0\"%\""

    # Tier legend table on right side
    tier_data = [["Rep", "QTD Vol", "Target", "Ach %", "Tier"]]
    for _, row in pace_df.sort_values("QTD_Ach", ascending=False).iterrows():
        tier_data.append([
            str(row["Rep"])[:14],
            fmt_num(row["QTD_Total"]),
            fmt_num(row["QTD_Target"]),
            fmt_pct(row["QTD_Ach"]),
            str(row["Tier"]),
        ])
    if len(tier_data) > 1:
        add_table(sl, Inches(9.2), Inches(1.3), Inches(3.8), Inches(5.5), tier_data)

    add_footer(sl, slide_num)
    print("  ✓ Slide 5: QTD Pacing")

    # ════════════════════════════════════════════════════════════
    # SLIDE 6: REP RANKINGS (Top 10 by QTD)
    # ════════════════════════════════════════════════════════════
    slide_num += 1
    sl = add_blank_slide()
    add_title_bar(sl, "Rep Rankings — Top 10 by QTD Volume",
                  f"{QUARTER_LABEL} Volume Leaders")

    rank_df = active_reps[["Rep", "QTD_Total", "Tier"]].copy()
    rank_df = rank_df.sort_values("QTD_Total", ascending=False).head(10)
    rank_df = rank_df.sort_values("QTD_Total", ascending=True)  # Reverse for horizontal bar

    chart_data = CategoryChartData()
    chart_data.categories = [str(r) for r in rank_df["Rep"].tolist()]
    chart_data.add_series("QTD Volume", [float(v) for v in rank_df["QTD_Total"].tolist()])

    chart_frame = sl.shapes.add_chart(
        XL_CHART_TYPE.BAR_CLUSTERED, Inches(0.5), Inches(1.3),
        Inches(9), Inches(5.5), chart_data
    )
    chart = chart_frame.chart
    chart.has_legend = False

    series = chart.plots[0].series[0]
    series.format.fill.solid()
    series.format.fill.fore_color.rgb = BLUE

    series.has_data_labels = True
    series.data_labels.font.size = Pt(9)
    series.data_labels.font.name = "Arial"
    series.data_labels.number_format = "#,##0"

    cat_axis = chart.category_axis
    cat_axis.tick_labels.font.size = Pt(9)
    cat_axis.tick_labels.font.name = "Arial"
    val_axis = chart.value_axis
    val_axis.tick_labels.font.size = Pt(8)
    val_axis.tick_labels.font.name = "Arial"
    val_axis.tick_labels.number_format = "#,##0"

    # Tier key cards on right
    tier_y = Inches(1.5)
    for tier_name, tier_rgb in [("HIGH", GREEN), ("MID", GOLD), ("LOW", RED)]:
        tier_count = len(active_reps[active_reps["Tier"] == tier_name])
        card = sl.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE,
                                   Inches(10.0), tier_y, Inches(2.8), Inches(0.7))
        card.fill.solid()
        card.fill.fore_color.rgb = RGBColor(0xFA, 0xFA, 0xFA)
        card.line.color.rgb = tier_rgb
        card.line.width = Pt(2)

        add_text_box(sl, Inches(10.15), tier_y + Inches(0.05), Inches(2.5), Inches(0.3),
                     f"{tier_name} PERFORMERS", font_size=9, bold=True, color=tier_rgb)
        add_text_box(sl, Inches(10.15), tier_y + Inches(0.35), Inches(2.5), Inches(0.25),
                     f"{tier_count} reps", font_size=11, color=DKGRAY)
        tier_y += Inches(0.9)

    add_footer(sl, slide_num)
    print("  ✓ Slide 6: Rep Rankings")

    # ════════════════════════════════════════════════════════════
    # SLIDE 7: SKU ANALYSIS (pie chart + table)
    # ════════════════════════════════════════════════════════════
    slide_num += 1
    sl = add_blank_slide()
    add_title_bar(sl, "SKU Analysis",
                  f"Product Mix & Classification — {QUARTER_LABEL}")

    if len(sku_global_qtd) > 0:
        # Pie chart — top SKUs
        sku_top = sku_global_qtd.head(8).copy()
        other_vol = sku_global_qtd.iloc[8:]["QTD_Vol"].sum() if len(sku_global_qtd) > 8 else 0

        chart_data = CategoryChartData()
        cats = sku_top["SKU"].tolist()
        vals = [float(v) for v in sku_top["QTD_Vol"].tolist()]
        if other_vol > 0:
            cats.append("Other")
            vals.append(float(other_vol))
        chart_data.categories = cats
        chart_data.add_series("Volume", vals)

        chart_frame = sl.shapes.add_chart(
            XL_CHART_TYPE.PIE, Inches(0.3), Inches(1.3),
            Inches(6.5), Inches(5.5), chart_data
        )
        chart = chart_frame.chart
        chart.has_legend = True
        chart.legend.position = XL_LEGEND_POSITION.BOTTOM
        chart.legend.font.size = Pt(8)
        chart.legend.font.name = "Arial"

        plot = chart.plots[0]
        plot.has_data_labels = True
        data_labels = plot.data_labels
        data_labels.font.size = Pt(8)
        data_labels.font.name = "Arial"
        data_labels.number_format = "0.0%"
        data_labels.show_percentage = True
        data_labels.show_value = False

        # Classification table on right
        class_data = [["SKU", "QTD Volume", "% Share", "Speed"]]
        for _, row in sku_global_qtd.iterrows():
            class_data.append([
                str(row["SKU"]),
                fmt_num(row["QTD_Vol"]),
                fmt_pct(row["Pct"]),
                str(row["Speed"]),
            ])
        add_table(sl, Inches(7.0), Inches(1.3), Inches(5.8), Inches(5.0),
                  class_data, header_color=BLUE)

    add_footer(sl, slide_num)
    print("  ✓ Slide 7: SKU Analysis")

    # ════════════════════════════════════════════════════════════
    # SLIDE 8: REGIONAL PERFORMANCE
    # ════════════════════════════════════════════════════════════
    slide_num += 1
    sl = add_blank_slide()
    add_title_bar(sl, "Regional Performance",
                  f"Volume by Region — {MONTH_NAMES[RM]} vs {MONTH_NAMES[PRIOR_M]}")

    if len(REGIONS) > 0:
        reg_data = []
        for region in sorted(REGIONS):
            r_reps = active_reps[active_reps["Region"] == region]
            curr = float(r_reps[CURRENT_KEY].sum()) if CURRENT_KEY in r_reps.columns else 0
            prior = float(r_reps[PRIOR_KEY].sum()) if PRIOR_KEY in r_reps.columns else 0
            qtd = float(r_reps["QTD_Total"].sum())
            qtd_t = float(r_reps["QTD_Target"].sum())
            reg_data.append({
                "Region": region, "Current": curr, "Prior": prior,
                "QTD": qtd, "QTD_Target": qtd_t,
                "MoM": pct_change(curr, prior) if prior > 0 else 0,
                "Ach": (qtd / qtd_t) if qtd_t > 0 else 0,
            })
        reg_df = pd.DataFrame(reg_data)

        chart_data = CategoryChartData()
        chart_data.categories = reg_df["Region"].tolist()
        chart_data.add_series(MONTH_SHORT[RM], [float(v) for v in reg_df["Current"].tolist()])
        chart_data.add_series(MONTH_SHORT[PRIOR_M], [float(v) for v in reg_df["Prior"].tolist()])

        chart_frame = sl.shapes.add_chart(
            XL_CHART_TYPE.COLUMN_CLUSTERED, Inches(0.5), Inches(1.3),
            Inches(7.5), Inches(5.5), chart_data
        )
        chart = chart_frame.chart
        chart.has_legend = True
        chart.legend.position = XL_LEGEND_POSITION.BOTTOM
        chart.legend.font.size = Pt(9)
        chart.legend.font.name = "Arial"

        plot = chart.plots[0]
        plot.gap_width = 100
        plot.series[0].format.fill.solid()
        plot.series[0].format.fill.fore_color.rgb = BLUE
        plot.series[1].format.fill.solid()
        plot.series[1].format.fill.fore_color.rgb = LBLUE

        cat_axis = chart.category_axis
        cat_axis.tick_labels.font.size = Pt(9)
        cat_axis.tick_labels.font.name = "Arial"
        val_axis = chart.value_axis
        val_axis.tick_labels.font.size = Pt(8)
        val_axis.tick_labels.font.name = "Arial"
        val_axis.tick_labels.number_format = "#,##0"

        # Summary table on right
        reg_tbl = [["Region", "MoM %", "QTD Ach %", "QTD Volume"]]
        for _, row in reg_df.iterrows():
            reg_tbl.append([
                str(row["Region"]),
                fmt_pct(row["MoM"]),
                fmt_pct(row["Ach"]),
                fmt_num(row["QTD"]),
            ])
        add_table(sl, Inches(8.3), Inches(1.3), Inches(4.7), Inches(2.5),
                  reg_tbl, header_color=NAVY)

    add_footer(sl, slide_num)
    print("  ✓ Slide 8: Regional Performance")

    # ════════════════════════════════════════════════════════════
    # SLIDE 9: DISTRIBUTOR HEALTH
    # ════════════════════════════════════════════════════════════
    slide_num += 1
    sl = add_blank_slide()
    add_title_bar(sl, "Distributor Health",
                  "Active / Onboarded / Churned per Sales Rep")

    # Group by rep
    rep_dist_stats = []
    for _, rep_row in active_reps.iterrows():
        rep_name = rep_row["Rep"]
        rep_dealers = dealer_combined[dealer_combined["Rep"] == rep_name]
        rep_dist_stats.append({
            "Rep": rep_name,
            "Active": int(rep_dealers["W_curr"].sum()),
            "Onboarded": int((rep_dealers["Status"] == "Onboarded").sum()),
            "Reactivated": int((rep_dealers["Status"] == "Reactivated").sum()),
            "Churned": int((rep_dealers["Status"] == "Churned").sum()),
            "Inactive": int((rep_dealers["Status"].isin(["Inactive", "Churned"])).sum()),
        })
    dist_stats_df = pd.DataFrame(rep_dist_stats).sort_values("Active", ascending=False).reset_index(drop=True)

    if len(dist_stats_df) > 0:
        chart_data = CategoryChartData()
        chart_data.categories = dist_stats_df["Rep"].tolist()
        chart_data.add_series("Active", [int(v) for v in dist_stats_df["Active"].tolist()])
        chart_data.add_series("Onboarded", [int(v) for v in dist_stats_df["Onboarded"].tolist()])
        chart_data.add_series("Churned", [int(v) for v in dist_stats_df["Churned"].tolist()])

        chart_frame = sl.shapes.add_chart(
            XL_CHART_TYPE.COLUMN_STACKED, Inches(0.5), Inches(1.3),
            Inches(9), Inches(5.5), chart_data
        )
        chart = chart_frame.chart
        chart.has_legend = True
        chart.legend.position = XL_LEGEND_POSITION.BOTTOM
        chart.legend.font.size = Pt(9)
        chart.legend.font.name = "Arial"

        plot = chart.plots[0]
        plot.gap_width = 80
        plot.series[0].format.fill.solid()
        plot.series[0].format.fill.fore_color.rgb = BLUE
        plot.series[1].format.fill.solid()
        plot.series[1].format.fill.fore_color.rgb = TEAL
        plot.series[2].format.fill.solid()
        plot.series[2].format.fill.fore_color.rgb = RED

        cat_axis = chart.category_axis
        cat_axis.tick_labels.font.size = Pt(8)
        cat_axis.tick_labels.font.name = "Arial"
        val_axis = chart.value_axis
        val_axis.tick_labels.font.size = Pt(8)
        val_axis.tick_labels.font.name = "Arial"

    # Net change summary box
    net_box = sl.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE,
                                  Inches(9.8), Inches(1.5), Inches(3.2), Inches(2.5))
    net_box.fill.solid()
    net_box.fill.fore_color.rgb = RGBColor(0xFA, 0xFA, 0xFA)
    net_box.line.color.rgb = NAVY
    net_box.line.width = Pt(1.5)

    add_text_box(sl, Inches(10.0), Inches(1.6), Inches(2.8), Inches(0.3),
                 "NET CHANGE SUMMARY", font_size=10, bold=True, color=NAVY)
    summary_lines = [
        f"Active: {n_active_dists}",
        f"Retained: {int((dealer_combined['Status'] == 'Retained').sum())}",
        f"Onboarded: {n_onboarded}",
        f"Reactivated: {n_reactivated}",
        f"Churned: {n_churned}",
        f"Net Change: {'+' if dist_net_change >= 0 else ''}{dist_net_change}",
    ]
    y_off = Inches(2.0)
    for line in summary_lines:
        add_text_box(sl, Inches(10.0), y_off, Inches(2.8), Inches(0.22),
                     line, font_size=9, color=DKGRAY)
        y_off += Inches(0.22)

    add_footer(sl, slide_num)
    print("  ✓ Slide 9: Distributor Health")

    # ════════════════════════════════════════════════════════════
    # SLIDE 10: COVERAGE ANALYSIS
    # ════════════════════════════════════════════════════════════
    slide_num += 1
    sl = add_blank_slide()
    add_title_bar(sl, "Coverage Analysis",
                  "Territory Penetration & Reactivation Opportunities")

    coverage_df = calc_territory_penetration()
    if len(coverage_df) > 0:
        cov_data = [["Rep", "Territory", "Region", "Listed", "Active", "Penetration %", "Reactivation Opp"]]
        for _, row in coverage_df.sort_values("Penetration", ascending=False).iterrows():
            cov_data.append([
                str(row["Rep"]),
                str(row["Territory"]),
                str(row["Region"]),
                str(int(row["Total_Listed"])),
                str(int(row["Active"])),
                f"{row['Penetration']:.0f}%",
                str(int(row["Reactivation_Opp"])),
            ])
        add_table(sl, Inches(0.5), Inches(1.3), Inches(12.3), Inches(5.5),
                  cov_data,
                  col_widths=[Inches(2.2), Inches(2.0), Inches(1.8), Inches(1.2),
                              Inches(1.2), Inches(1.8), Inches(2.1)])

    add_footer(sl, slide_num)
    print("  ✓ Slide 10: Coverage Analysis")

    # ════════════════════════════════════════════════════════════
    # SLIDE 11: SALES FORCE ANALYSIS
    # ════════════════════════════════════════════════════════════
    slide_num += 1
    sl = add_blank_slide()
    add_title_bar(sl, "Sales Force Analysis",
                  "Rep Efficiency, Retention & Territory Utilization")

    efficiency_df = calc_rep_efficiency()
    if len(efficiency_df) > 0:
        eff_data = [["Rep", "Region", "Efficiency Score", "Vol/Listed", "Retention %", "Utilization %"]]
        for _, row in efficiency_df.iterrows():
            eff_score = row["Efficiency_Score"]
            # Colour indicator
            if eff_score > 40:
                indicator = "●"  # Green zone
            elif eff_score > 30:
                indicator = "◐"  # Gold zone
            else:
                indicator = "○"  # Red zone

            eff_data.append([
                str(row["Rep"]),
                str(row["Region"]),
                f"{indicator} {fmt_num(row['Vol_Per_Active'])}",
                fmt_num(row["Vol_Per_Listed"]),
                f"{row['Retention_Rate']:.0f}%",
                f"{row['Utilization']:.0f}%",
            ])
        add_table(sl, Inches(0.5), Inches(1.3), Inches(12.3), Inches(5.5),
                  eff_data,
                  col_widths=[Inches(2.5), Inches(2.0), Inches(2.3), Inches(1.8),
                              Inches(1.8), Inches(1.9)])

    # Score legend
    add_text_box(sl, Inches(0.5), Inches(6.9), Inches(12), Inches(0.3),
                 "● Score > 40 (Strong)    ◐ Score > 30 (Moderate)    ○ Score < 30 (Needs Attention)",
                 font_size=8, color=DKGRAY)

    add_footer(sl, slide_num)
    print("  ✓ Slide 11: Sales Force Analysis")

    # ════════════════════════════════════════════════════════════
    # SLIDE 12: SKU INSIGHTS (regional heatmap)
    # ════════════════════════════════════════════════════════════
    slide_num += 1
    sl = add_blank_slide()
    add_title_bar(sl, "SKU Insights by Region",
                  "Regional SKU Preference & Fast/Slow Mover Analysis")

    if HAS_MATPLOTLIB and len(sku_qtd) > 0:
        # Pivot: Region × SKU → QTD volume
        sku_region_pivot = sku_qtd.groupby(["Region", "SKU"])["QTD_Vol"].sum().reset_index()
        heat_pivot = sku_region_pivot.pivot_table(index="Region", columns="SKU", values="QTD_Vol", fill_value=0)

        # Only keep top 8 SKUs for readability
        top_skus = sku_global_qtd.head(8)["SKU"].tolist()
        heat_cols = [c for c in top_skus if c in heat_pivot.columns]
        if heat_cols:
            heat_pivot = heat_pivot[heat_cols]

            fig, ax = plt.subplots(figsize=(11, 4))
            # Normalise for colour intensity
            data_array = heat_pivot.values.astype(float)
            max_val = data_array.max() if data_array.max() > 0 else 1

            cmap = plt.cm.Blues
            im = ax.imshow(data_array / max_val, cmap=cmap, aspect="auto", vmin=0, vmax=1)

            ax.set_xticks(range(len(heat_cols)))
            ax.set_xticklabels(heat_cols, fontsize=8, rotation=30, ha="right")
            ax.set_yticks(range(len(heat_pivot.index)))
            ax.set_yticklabels(heat_pivot.index.tolist(), fontsize=9)

            # Annotate cells with actual values
            for i in range(data_array.shape[0]):
                for j in range(data_array.shape[1]):
                    val = data_array[i, j]
                    color = "white" if (val / max_val) > 0.6 else "black"
                    ax.text(j, i, f"{int(val):,}", ha="center", va="center",
                            fontsize=8, color=color, fontweight="bold")

            ax.set_title("QTD Volume by Region × SKU", fontsize=11, fontweight="bold",
                         color="#1F3864", pad=10)
            plt.colorbar(im, ax=ax, shrink=0.8, label="Volume (relative)")
            plt.tight_layout()

            heatmap_path = os.path.join(CONFIG["output_dir"], "_pptx_sku_heatmap.png")
            fig.savefig(heatmap_path, dpi=150, bbox_inches="tight", facecolor="white")
            plt.close(fig)

            sl.shapes.add_picture(heatmap_path, Inches(0.8), Inches(1.4), Inches(11.5), Inches(5.0))

            # Clean up temp file
            try:
                os.remove(heatmap_path)
            except OSError:
                pass
    else:
        # Fallback: table
        sku_reg_data = [["Region", "SKU", "QTD Volume", "Speed"]]
        if len(sku_qtd) > 0:
            sku_reg_summary = sku_qtd.groupby(["Region", "SKU"])["QTD_Vol"].sum().reset_index()
            sku_reg_summary = sku_reg_summary.merge(sku_global_qtd[["SKU", "Speed"]], on="SKU", how="left")
            for _, row in sku_reg_summary.sort_values(["Region", "QTD_Vol"], ascending=[True, False]).head(20).iterrows():
                sku_reg_data.append([str(row["Region"]), str(row["SKU"]), fmt_num(row["QTD_Vol"]), str(row.get("Speed", ""))])
            add_table(sl, Inches(0.5), Inches(1.3), Inches(12.3), Inches(5.5), sku_reg_data)

    add_footer(sl, slide_num)
    print("  ✓ Slide 12: SKU Insights")

    # ════════════════════════════════════════════════════════════
    # SLIDE 13: GROWTH DIAGNOSTICS (waterfall)
    # ════════════════════════════════════════════════════════════
    slide_num += 1
    sl = add_blank_slide()
    add_title_bar(sl, "Growth Diagnostics",
                  f"Top Contributors & Detractors — {MONTH_NAMES[RM]} vs {MONTH_NAMES[PRIOR_M]}")

    if PRIOR_KEY in active_reps.columns:
        growth_df = active_reps[["Rep", CURRENT_KEY, PRIOR_KEY]].copy()
        growth_df["Change"] = growth_df[CURRENT_KEY] - growth_df[PRIOR_KEY]
        growth_df = growth_df.sort_values("Change", ascending=False)

        # Top 5 contributors + bottom 5 detractors
        top5 = growth_df.head(5)
        bot5 = growth_df.tail(5).sort_values("Change", ascending=True)

        if HAS_MATPLOTLIB:
            fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4.5))

            # Top contributors
            colors_top = ["#2D8A4E" if v >= 0 else "#C0392B" for v in top5["Change"]]
            ax1.barh(top5["Rep"].tolist()[::-1], top5["Change"].tolist()[::-1], color=colors_top[::-1])
            ax1.set_title("Top 5 Contributors", fontsize=11, fontweight="bold", color="#1F3864")
            ax1.set_xlabel("Volume Change", fontsize=9)
            for i, v in enumerate(top5["Change"].tolist()[::-1]):
                ax1.text(v + (50 if v >= 0 else -50), i, f"{int(v):+,}", va="center",
                         fontsize=8, fontweight="bold", ha="left" if v >= 0 else "right")
            ax1.tick_params(axis="y", labelsize=9)
            ax1.tick_params(axis="x", labelsize=8)
            ax1.axvline(0, color="gray", linewidth=0.5)

            # Top detractors
            colors_bot = ["#C0392B" if v < 0 else "#2D8A4E" for v in bot5["Change"]]
            ax2.barh(bot5["Rep"].tolist()[::-1], bot5["Change"].tolist()[::-1], color=colors_bot[::-1])
            ax2.set_title("Top 5 Detractors", fontsize=11, fontweight="bold", color="#1F3864")
            ax2.set_xlabel("Volume Change", fontsize=9)
            for i, v in enumerate(bot5["Change"].tolist()[::-1]):
                ax2.text(v + (50 if v >= 0 else -50), i, f"{int(v):+,}", va="center",
                         fontsize=8, fontweight="bold", ha="left" if v >= 0 else "right")
            ax2.tick_params(axis="y", labelsize=10)
            ax2.tick_params(axis="x", labelsize=8)
            ax2.axvline(0, color="gray", linewidth=0.5)

            plt.tight_layout()

            waterfall_path = os.path.join(CONFIG["output_dir"], "_pptx_growth_diag.png")
            fig.savefig(waterfall_path, dpi=150, bbox_inches="tight", facecolor="white")
            plt.close(fig)

            sl.shapes.add_picture(waterfall_path, Inches(0.5), Inches(1.4), Inches(12.3), Inches(5.0))

            try:
                os.remove(waterfall_path)
            except OSError:
                pass
        else:
            # Fallback table
            diag_data = [["Rep", "Current", "Prior", "Change", "Direction"]]
            combined = pd.concat([top5, bot5]).drop_duplicates("Rep")
            for _, row in combined.iterrows():
                direction = "▲" if row["Change"] >= 0 else "▼"
                diag_data.append([
                    str(row["Rep"]),
                    fmt_num(row[CURRENT_KEY]),
                    fmt_num(row[PRIOR_KEY]),
                    f"{int(row['Change']):+,}",
                    direction,
                ])
            add_table(sl, Inches(0.5), Inches(1.3), Inches(12.3), Inches(5.0), diag_data)

    # Overall change summary
    total_change = total_volume_curr - total_volume_prior
    direction = "▲" if total_change >= 0 else "▼"
    add_text_box(sl, Inches(0.5), Inches(6.6), Inches(12), Inches(0.4),
                 f"Total Volume Change: {direction} {int(total_change):+,} bottles  ({fmt_pct(mom_growth)} MoM)",
                 font_size=10, bold=True, color=NAVY)

    add_footer(sl, slide_num)
    print("  ✓ Slide 13: Growth Diagnostics")

    # ════════════════════════════════════════════════════════════
    # QUARTER CLOSE SLIDES (Conditional on IS_QUARTER_END)
    # ════════════════════════════════════════════════════════════
    if IS_QUARTER_END:
        prior_q_num = RQ - 1 if RQ > 1 else 4
        prior_q_year = RY if RQ > 1 else RY - 1
        pq_months = quarter_months(prior_q_num)
        pq_label = f"Q{prior_q_num} {prior_q_year}"
        reg_list = sorted([r for r in (REGIONS if len(REGIONS) > 0 else rep_raw["Region"].unique()) if r and r != "Unknown"])

        # ── QC Slide 1A: Rep Performance Graph Across All Reps ───
        slide_num += 1
        sl = add_blank_slide()
        add_title_bar(sl, f"Quarter Close — Rep Performance Graph ({QUARTER_LABEL})",
                      f"Sales Rep Volume vs Target Across All Reps — {QUARTER_LABEL} Close")

        q_reps = rep_raw[(rep_raw["Year"] == RY) & (rep_raw["Month"].isin(Q_MONTHS))]
        rep_summary = q_reps.groupby(["Rep", "Region"]).agg(Actual=("Actual", "sum"), Target=("Target", "sum")).reset_index()
        pq_reps = rep_raw[(rep_raw["Year"] == prior_q_year) & (rep_raw["Month"].isin(pq_months))].groupby("Rep")["Actual"].sum().reset_index().rename(columns={"Actual": "PQ_Actual"})
        rep_summary = rep_summary.merge(pq_reps, on="Rep", how="left").fillna({"PQ_Actual": 0})
        rep_summary["Ach"] = np.where(rep_summary["Target"] > 0, rep_summary["Actual"] / rep_summary["Target"], np.nan)
        rep_summary["QvQ_Pct"] = np.where(rep_summary["PQ_Actual"] > 0, (rep_summary["Actual"] - rep_summary["PQ_Actual"]) / rep_summary["PQ_Actual"], np.nan)
        rep_summary = rep_summary.sort_values("Actual", ascending=False).reset_index(drop=True)

        cdata_qc1 = CategoryChartData()
        cdata_qc1.categories = [str(r) for r in rep_summary["Rep"].tolist()]
        cdata_qc1.add_series(f"{QUARTER_LABEL} Actual", [float(v) for v in rep_summary["Actual"].tolist()])
        cdata_qc1.add_series(f"{QUARTER_LABEL} Target", [float(v) for v in rep_summary["Target"].tolist()])
        cf_qc1 = sl.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, Inches(0.5), Inches(1.3), Inches(12.33), Inches(4.3), cdata_qc1)
        chart_qc1 = cf_qc1.chart
        chart_qc1.has_legend = True
        chart_qc1.legend.position = XL_LEGEND_POSITION.BOTTOM
        cat_axis_qc1 = chart_qc1.category_axis
        cat_axis_qc1.tick_labels.font.size = Pt(8)
        plot_qc1 = chart_qc1.plots[0]
        plot_qc1.series[0].format.fill.solid()
        plot_qc1.series[0].format.fill.fore_color.rgb = BLUE
        plot_qc1.series[1].format.fill.solid()
        plot_qc1.series[1].format.fill.fore_color.rgb = RGBColor(0xE0, 0x7B, 0x39)

        tot_q_act = rep_summary["Actual"].sum()
        tot_q_tgt = rep_summary["Target"].sum()
        tot_q_ach = (tot_q_act / tot_q_tgt) if tot_q_tgt > 0 else 0
        top_rep_name = rep_summary.iloc[0]["Rep"] if len(rep_summary) > 0 else "N/A"
        top_rep_vol = rep_summary.iloc[0]["Actual"] if len(rep_summary) > 0 else 0

        add_kpi_card(sl, Inches(0.5), Inches(5.8), Inches(2.9), Inches(1.0), f"{QUARTER_LABEL} Total Volume", fmt_num(tot_q_act), GREEN if tot_q_ach >= 0.9 else GOLD, f"Target: {fmt_num(tot_q_tgt)}")
        add_kpi_card(sl, Inches(3.6), Inches(5.8), Inches(2.9), Inches(1.0), "Quarter Achievement", fmt_pct(tot_q_ach), GREEN if tot_q_ach >= 0.9 else (GOLD if tot_q_ach >= 0.75 else RED), f"Global Portfolio")
        add_kpi_card(sl, Inches(6.7), Inches(5.8), Inches(3.2), Inches(1.0), "Top Performing Rep", str(top_rep_name), BLUE, f"Vol: {fmt_num(top_rep_vol)} bottles")
        add_kpi_card(sl, Inches(10.1), Inches(5.8), Inches(2.7), Inches(1.0), "Active Sales Force", f"{len(rep_summary)} Reps", TEAL, f"Covering {len(reg_list)} Regions")
        add_footer(sl, slide_num)
        print(f"  ✓ Slide {slide_num}: Quarter Close — Rep Performance Graph")

        # ── QC Slide 1B: Rep Rankings & Achievement (Side-by-Side) ─
        slide_num += 1
        sl = add_blank_slide()
        add_title_bar(sl, f"Quarter Close — Rep Rankings & Achievement ({QUARTER_LABEL})",
                      f"Full Sales Force Ranking & QvQ Performance vs {pq_label}")

        n_reps = len(rep_summary)
        mid = (n_reps + 1) // 2
        col_w_split = [Inches(0.55), Inches(1.5), Inches(1.1), Inches(0.95), Inches(0.75), Inches(0.55), Inches(0.55)]

        tbl_left = [["Rank", "Rep", "Region", f"{QUARTER_LABEL} Vol", "Target", "Ach %", "QvQ %"]]
        for rank, (_, row) in enumerate(rep_summary.iloc[:mid].iterrows(), 1):
            tbl_left.append([
                str(rank), str(row["Rep"])[:15], str(row["Region"])[:12],
                fmt_num(row["Actual"]), fmt_num(row["Target"]), fmt_pct(row["Ach"]), fmt_pct(row["QvQ_Pct"])
            ])
        add_table(sl, Inches(0.5), Inches(1.3), Inches(5.95), Inches(5.4), tbl_left, col_widths=col_w_split)

        tbl_right = [["Rank", "Rep", "Region", f"{QUARTER_LABEL} Vol", "Target", "Ach %", "QvQ %"]]
        for rank_offset, (_, row) in enumerate(rep_summary.iloc[mid:].iterrows(), 1):
            rank = mid + rank_offset
            tbl_right.append([
                str(rank), str(row["Rep"])[:15], str(row["Region"])[:12],
                fmt_num(row["Actual"]), fmt_num(row["Target"]), fmt_pct(row["Ach"]), fmt_pct(row["QvQ_Pct"])
            ])
        add_table(sl, Inches(6.88), Inches(1.3), Inches(5.95), Inches(5.4), tbl_right, col_widths=col_w_split)
        add_footer(sl, slide_num)
        print(f"  ✓ Slide {slide_num}: Quarter Close — Rep Rankings (Side-by-Side)")

        # ── QC Slide 2: Trends Across Volumes per Region & Globally ──
        slide_num += 1
        sl = add_blank_slide()
        add_title_bar(sl, f"Quarter Close — Regional & Global Volume Trends ({QUARTER_LABEL})",
                      f"Monthly Volume Progression Across {', '.join(MONTH_SHORT[m] for m in Q_MONTHS)}")

        piv_reg = q_reps.pivot_table(index="Region", columns="Month", values="Actual", aggfunc="sum", fill_value=0)
        for m in Q_MONTHS:
            if m not in piv_reg.columns:
                piv_reg[m] = 0
        piv_reg = piv_reg[Q_MONTHS]
        global_monthly = piv_reg.sum(axis=0)

        cdata_qc2 = CategoryChartData()
        cdata_qc2.categories = [MONTH_SHORT[m] for m in Q_MONTHS]
        for reg in piv_reg.index:
            cdata_qc2.add_series(str(reg), [float(v) for v in piv_reg.loc[reg].tolist()])
        cdata_qc2.add_series("Global Total", [float(v) for v in global_monthly.tolist()])

        cf_qc2 = sl.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, Inches(0.5), Inches(1.3), Inches(7.5), Inches(4.5), cdata_qc2)
        chart_qc2 = cf_qc2.chart
        chart_qc2.has_legend = True
        chart_qc2.legend.position = XL_LEGEND_POSITION.BOTTOM

        trend_tbl = [["Region"] + [MONTH_SHORT[m] for m in Q_MONTHS] + [f"{QUARTER_LABEL} Total", "% Share"]]
        tot_all = piv_reg.values.sum()
        for reg in piv_reg.index:
            r_tot = piv_reg.loc[reg].sum()
            sh = (r_tot / tot_all) if tot_all > 0 else 0
            trend_tbl.append([str(reg)] + [fmt_num(piv_reg.loc[reg, m]) for m in Q_MONTHS] + [fmt_num(r_tot), fmt_pct(sh)])
        trend_tbl.append(["Global Total"] + [fmt_num(global_monthly[m]) for m in Q_MONTHS] + [fmt_num(tot_all), "100.0%"])

        add_table(sl, Inches(8.2), Inches(1.3), Inches(4.6), Inches(3.4), trend_tbl,
                  col_widths=[Inches(1.4), Inches(0.6), Inches(0.6), Inches(0.6), Inches(0.9), Inches(0.5)])

        callout_box = sl.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(8.2), Inches(4.9), Inches(4.6), Inches(1.8))
        callout_box.fill.solid()
        callout_box.fill.fore_color.rgb = RGBColor(0xEB, 0xF5, 0xFB)
        callout_box.line.color.rgb = BLUE
        add_text_box(sl, Inches(8.4), Inches(4.95), Inches(4.2), Inches(0.3), "QUARTER VOLUME TRAJECTORY", font_size=10, bold=True, color=NAVY)
        q_start_v = global_monthly[Q_MONTHS[0]]
        q_end_v = global_monthly[Q_MONTHS[-1]]
        q_prog_pct = ((q_end_v - q_start_v) / q_start_v) if q_start_v > 0 else 0
        top_contrib = piv_reg.sum(axis=1).idxmax() if len(piv_reg) > 0 else "N/A"
        t_text = (f"• Quarter volume moved from {fmt_num(q_start_v)} ({MONTH_SHORT[Q_MONTHS[0]]}) to {fmt_num(q_end_v)} ({MONTH_SHORT[Q_MONTHS[-1]]}) "
                  f"({fmt_pct(q_prog_pct)} closing velocity).\n"
                  f"• Top contributing region: {top_contrib}.\n"
                  f"• Global average monthly run-rate: {fmt_num(tot_all / 3)} bottles/month.")
        add_text_box(sl, Inches(8.4), Inches(5.3), Inches(4.2), Inches(1.3), t_text, font_size=8.5, color=DKGRAY)
        add_footer(sl, slide_num)
        print(f"  ✓ Slide {slide_num}: Quarter Close — Volume Trends")

        # ── QC Slide 3: Sales & Collections per Region & Globally ───
        slide_num += 1
        sl = add_blank_slide()
        add_title_bar(sl, f"Quarter Close — Sales & Collections ({QUARTER_LABEL})",
                      f"Regional & Global Revenue Realization, Collection Efficiency & Receivables")

        q_coll = collections_raw[(collections_raw["Year"] == RY) & (collections_raw["Month"].isin(Q_MONTHS))] if len(collections_raw) > 0 else pd.DataFrame()
        if len(q_coll) > 0:
            coll_reg = q_coll.groupby("Region").agg(Sales=("Sales", "sum"), Collections=("Collections", "sum")).reset_index()
            coll_reg["Rate"] = np.where(coll_reg["Sales"] > 0, coll_reg["Collections"] / coll_reg["Sales"], 0.0)
            coll_reg["Aged_AR"] = coll_reg["Sales"] - coll_reg["Collections"]

            cdata_qc3 = CategoryChartData()
            cdata_qc3.categories = coll_reg["Region"].tolist() + ["Global Total"]
            tot_s = coll_reg["Sales"].sum()
            tot_c = coll_reg["Collections"].sum()
            cdata_qc3.add_series("Quarter Sales", [float(v) for v in coll_reg["Sales"].tolist()] + [float(tot_s)])
            cdata_qc3.add_series("Quarter Collections", [float(v) for v in coll_reg["Collections"].tolist()] + [float(tot_c)])

            cf_qc3 = sl.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, Inches(0.5), Inches(1.3), Inches(7.2), Inches(4.4), cdata_qc3)
            chart_qc3 = cf_qc3.chart
            chart_qc3.has_legend = True
            chart_qc3.legend.position = XL_LEGEND_POSITION.BOTTOM
            plot_qc3 = chart_qc3.plots[0]
            plot_qc3.series[0].format.fill.solid()
            plot_qc3.series[0].format.fill.fore_color.rgb = BLUE
            plot_qc3.series[1].format.fill.solid()
            plot_qc3.series[1].format.fill.fore_color.rgb = TEAL

            coll_tbl = [["Region", "Sales", "Collections", "Coll %", "Aged AR", "Health"]]
            for _, row in coll_reg.iterrows():
                health = "ALIGNED" if row["Rate"] >= 0.85 else ("MONITOR" if row["Rate"] >= 0.70 else "URGENT")
                coll_tbl.append([str(row["Region"]), fmt_num(row["Sales"]), fmt_num(row["Collections"]), fmt_pct(row["Rate"]), fmt_num(row["Aged_AR"]), health])
            g_rate = (tot_c / tot_s) if tot_s > 0 else 0
            g_health = "ALIGNED" if g_rate >= 0.85 else ("MONITOR" if g_rate >= 0.70 else "URGENT")
            coll_tbl.append(["Global Total", fmt_num(tot_s), fmt_num(tot_c), fmt_pct(g_rate), fmt_num(tot_s - tot_c), g_health])

            add_table(sl, Inches(7.9), Inches(1.3), Inches(4.9), Inches(3.2), coll_tbl,
                      col_widths=[Inches(1.2), Inches(0.8), Inches(0.8), Inches(0.6), Inches(0.8), Inches(0.7)])

            g_coll_status = GREEN if g_rate >= 0.85 else (GOLD if g_rate >= 0.70 else RED)
            add_kpi_card(sl, Inches(0.5), Inches(5.8), Inches(2.9), Inches(1.0), f"{QUARTER_LABEL} Total Sales", fmt_num(tot_s), BLUE, "Total Invoiced Revenue")
            add_kpi_card(sl, Inches(3.6), Inches(5.8), Inches(2.9), Inches(1.0), "Total Collections", fmt_num(tot_c), TEAL, "Total Realized Cash")
            add_kpi_card(sl, Inches(6.7), Inches(5.8), Inches(3.2), Inches(1.0), "Quarter Collection %", fmt_pct(g_rate), g_coll_status, "Target: ≥ 85.0%")
            add_kpi_card(sl, Inches(10.1), Inches(5.8), Inches(2.7), Inches(1.0), "Outstanding Receivables", fmt_num(tot_s - tot_c), RED if (tot_s - tot_c) > 0 else GREEN, f"AR % of Sales: {fmt_pct((tot_s - tot_c) / tot_s if tot_s > 0 else 0)}")
        else:
            add_text_box(sl, Inches(2.0), Inches(3.0), Inches(9.0), Inches(1.0), "No Collections Data Available for this Quarter", font_size=16, color=DKGRAY, alignment=PP_ALIGN.CENTER)

        add_footer(sl, slide_num)
        print(f"  ✓ Slide {slide_num}: Quarter Close — Sales & Collections")

        # ── QC Slide 4: Global & Regional SKU Performance ──────────
        slide_num += 1
        sl = add_blank_slide()
        add_title_bar(sl, f"Quarter Close — Global & Regional SKU Performance ({QUARTER_LABEL})",
                      f"Product Portfolio Volume, Velocity & Regional Distribution — {QUARTER_LABEL}")

        q_sku = sku_raw[(sku_raw["Year"] == RY) & (sku_raw["Month"].isin(Q_MONTHS))]
        sku_tot = q_sku.groupby("SKU")["Volume"].sum().reset_index().sort_values("Volume", ascending=False).reset_index(drop=True)
        sku_piv = q_sku.pivot_table(index="SKU", columns="Region", values="Volume", aggfunc="sum", fill_value=0)
        for reg in reg_list:
            if reg not in sku_piv.columns:
                sku_piv[reg] = 0
        sku_piv = sku_piv[reg_list]
        sku_merged = sku_tot.merge(sku_piv, on="SKU", how="left")

        cdata_qc4 = CategoryChartData()
        top_sku_chart = sku_merged.head(8)
        cdata_qc4.categories = [str(s)[:14] for s in top_sku_chart["SKU"].tolist()]
        cdata_qc4.add_series("Quarter Volume", [float(v) for v in top_sku_chart["Volume"].tolist()])

        cf_qc4 = sl.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, Inches(0.5), Inches(1.3), Inches(6.8), Inches(4.3), cdata_qc4)
        chart_qc4 = cf_qc4.chart
        chart_qc4.has_legend = False
        plot_qc4 = chart_qc4.plots[0]
        plot_qc4.series[0].format.fill.solid()
        plot_qc4.series[0].format.fill.fore_color.rgb = BLUE

        tot_sku_vol = sku_tot["Volume"].sum()
        sku_tbl = [["SKU", "Speed"] + reg_list + ["Quarter Total", "% Share"]]
        for _, row in sku_merged.head(10).iterrows():
            v = row["Volume"]
            sh = (v / tot_sku_vol) if tot_sku_vol > 0 else 0
            speed = "FAST" if sh >= 0.15 else ("NORMAL" if sh >= 0.05 else "SLOW")
            sku_tbl.append([str(row["SKU"])[:14], speed] + [fmt_num(row[r]) for r in reg_list] + [fmt_num(v), fmt_pct(sh)])

        add_table(sl, Inches(7.5), Inches(1.3), Inches(5.3), Inches(4.3), sku_tbl,
                  col_widths=[Inches(1.4), Inches(0.7)] + [Inches(0.7) for _ in reg_list] + [Inches(0.9), Inches(0.6)])

        top_sku_name = sku_tot.iloc[0]["SKU"] if len(sku_tot) > 0 else "N/A"
        top_sku_v = sku_tot.iloc[0]["Volume"] if len(sku_tot) > 0 else 0
        top_sku_share = (top_sku_v / tot_sku_vol) if tot_sku_vol > 0 else 0

        add_kpi_card(sl, Inches(0.5), Inches(5.8), Inches(2.9), Inches(1.0), "Quarter SKU Volume", fmt_num(tot_sku_vol), BLUE, f"Across {len(sku_tot)} Active SKUs")
        add_kpi_card(sl, Inches(3.6), Inches(5.8), Inches(2.9), Inches(1.0), "Top SKU", str(top_sku_name)[:16], TEAL, f"Vol: {fmt_num(top_sku_v)} ({fmt_pct(top_sku_share)})")
        add_kpi_card(sl, Inches(6.7), Inches(5.8), Inches(3.2), Inches(1.0), "Core Portfolio Share", fmt_pct(sku_tot.head(3)["Volume"].sum() / tot_sku_vol if tot_sku_vol > 0 else 0), GOLD, "Top 3 Products Volume %")
        add_kpi_card(sl, Inches(10.1), Inches(5.8), Inches(2.7), Inches(1.0), "Regional Presence", f"{len(reg_list)} Regions", GREEN, "100% SKU Coverage")
        add_footer(sl, slide_num)
        print(f"  ✓ Slide {slide_num}: Quarter Close — SKU Performance")

    # ════════════════════════════════════════════════════════════
    # ANNUAL / MULTI-PERIOD PERFORMANCE SLIDES
    # Generated at Half Year (RM == 6) and Full Year (RM == 12) only
    # ════════════════════════════════════════════════════════════
    if IS_ANNUAL_REVIEW:
        ann_months = list(range(1, RM + 1))
        period_title = "Half-Year Close (H1)" if IS_HALF_YEAR else "Annual Close (Full Year)"
        reg_list = sorted([r for r in (REGIONS if len(REGIONS) > 0 else rep_raw["Region"].unique()) if r and r != "Unknown"])

        # ── Annual Slide 1A: Rep Performance Graph Across All Reps ─
        slide_num += 1
        sl = add_blank_slide()
        add_title_bar(sl, f"{period_title} — Rep Performance Graph ({ANNUAL_SHORT})",
                      f"Sales Rep YTD Volume vs Target Across All Reps ({MONTH_SHORT[1]}–{MONTH_SHORT[RM]} {RY})")

        ann_reps = rep_raw[(rep_raw["Year"] == RY) & (rep_raw["Month"].isin(ann_months))]
        ann_rep_sum = ann_reps.groupby(["Rep", "Region"]).agg(Actual=("Actual", "sum"), Target=("Target", "sum")).reset_index()
        ann_rep_sum["Ach"] = np.where(ann_rep_sum["Target"] > 0, ann_rep_sum["Actual"] / ann_rep_sum["Target"], np.nan)
        ann_rep_sum = ann_rep_sum.sort_values("Actual", ascending=False).reset_index(drop=True)

        cdata_a1 = CategoryChartData()
        cdata_a1.categories = [str(r) for r in ann_rep_sum["Rep"].tolist()]
        cdata_a1.add_series(f"{ANNUAL_SHORT} Actual", [float(v) for v in ann_rep_sum["Actual"].tolist()])
        cdata_a1.add_series(f"{ANNUAL_SHORT} Target", [float(v) for v in ann_rep_sum["Target"].tolist()])

        cf_a1 = sl.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, Inches(0.5), Inches(1.3), Inches(12.33), Inches(4.3), cdata_a1)
        chart_a1 = cf_a1.chart
        chart_a1.has_legend = True
        chart_a1.legend.position = XL_LEGEND_POSITION.BOTTOM
        cat_axis_a1 = chart_a1.category_axis
        cat_axis_a1.tick_labels.font.size = Pt(8)
        plot_a1 = chart_a1.plots[0]
        plot_a1.series[0].format.fill.solid()
        plot_a1.series[0].format.fill.fore_color.rgb = BLUE
        plot_a1.series[1].format.fill.solid()
        plot_a1.series[1].format.fill.fore_color.rgb = RGBColor(0xE0, 0x7B, 0x39)

        tot_ann_act = ann_rep_sum["Actual"].sum()
        tot_ann_tgt = ann_rep_sum["Target"].sum()
        tot_ann_ach = (tot_ann_act / tot_ann_tgt) if tot_ann_tgt > 0 else 0
        top_ann_rep = ann_rep_sum.iloc[0]["Rep"] if len(ann_rep_sum) > 0 else "N/A"
        top_ann_vol = ann_rep_sum.iloc[0]["Actual"] if len(ann_rep_sum) > 0 else 0

        add_kpi_card(sl, Inches(0.5), Inches(5.8), Inches(2.9), Inches(1.0), f"{ANNUAL_SHORT} Global Volume", fmt_num(tot_ann_act), GREEN if tot_ann_ach >= 0.9 else GOLD, f"Target: {fmt_num(tot_ann_tgt)}")
        add_kpi_card(sl, Inches(3.6), Inches(5.8), Inches(2.9), Inches(1.0), f"{ANNUAL_SHORT} Overall Ach %", fmt_pct(tot_ann_ach), GREEN if tot_ann_ach >= 0.9 else (GOLD if tot_ann_ach >= 0.75 else RED), "Cumulative Performance")
        add_kpi_card(sl, Inches(6.7), Inches(5.8), Inches(3.2), Inches(1.0), f"{ANNUAL_SHORT} Top Performer", str(top_ann_rep), BLUE, f"Vol: {fmt_num(top_ann_vol)} bottles")
        add_kpi_card(sl, Inches(10.1), Inches(5.8), Inches(2.7), Inches(1.0), "Total Sales Force", f"{len(ann_rep_sum)} Reps", TEAL, "Cumulative Period")
        add_footer(sl, slide_num)
        print(f"  ✓ Slide {slide_num}: {period_title} — Rep Performance Graph")

        # ── Annual Slide 1B: Rep Rankings & Achievement (Side-by-Side)
        slide_num += 1
        sl = add_blank_slide()
        add_title_bar(sl, f"{period_title} — Rep Rankings & Achievement ({ANNUAL_SHORT})",
                      f"Full Sales Force Cumulative Ranking & Performance Tiers ({MONTH_SHORT[1]}–{MONTH_SHORT[RM]} {RY})")

        n_ann_reps = len(ann_rep_sum)
        ann_mid = (n_ann_reps + 1) // 2
        col_w_ann = [Inches(0.55), Inches(1.5), Inches(1.1), Inches(0.95), Inches(0.75), Inches(0.55), Inches(0.55)]

        tbl_ann_left = [["Rank", "Rep", "Region", f"{ANNUAL_SHORT} Vol", "Target", "Ach %", "Tier"]]
        for rank, (_, row) in enumerate(ann_rep_sum.iloc[:ann_mid].iterrows(), 1):
            tier = "HIGH" if row["Ach"] >= 0.9 else ("MID" if row["Ach"] >= 0.75 else "LOW")
            tbl_ann_left.append([
                str(rank), str(row["Rep"])[:15], str(row["Region"])[:12],
                fmt_num(row["Actual"]), fmt_num(row["Target"]), fmt_pct(row["Ach"]), tier
            ])
        add_table(sl, Inches(0.5), Inches(1.3), Inches(5.95), Inches(5.4), tbl_ann_left, col_widths=col_w_ann)

        tbl_ann_right = [["Rank", "Rep", "Region", f"{ANNUAL_SHORT} Vol", "Target", "Ach %", "Tier"]]
        for rank_offset, (_, row) in enumerate(ann_rep_sum.iloc[ann_mid:].iterrows(), 1):
            rank = ann_mid + rank_offset
            tier = "HIGH" if row["Ach"] >= 0.9 else ("MID" if row["Ach"] >= 0.75 else "LOW")
            tbl_ann_right.append([
                str(rank), str(row["Rep"])[:15], str(row["Region"])[:12],
                fmt_num(row["Actual"]), fmt_num(row["Target"]), fmt_pct(row["Ach"]), tier
            ])
        add_table(sl, Inches(6.88), Inches(1.3), Inches(5.95), Inches(5.4), tbl_ann_right, col_widths=col_w_ann)
        add_footer(sl, slide_num)
        print(f"  ✓ Slide {slide_num}: {period_title} — Rep Rankings (Side-by-Side)")

        # ── Annual Slide 2: Regional & Global Volume Trends ─────────
        slide_num += 1
        sl = add_blank_slide()
        add_title_bar(sl, f"{period_title} — Regional & Global Volume Trends ({ANNUAL_SHORT})",
                      f"Monthly Volume Trajectory Across {MONTH_SHORT[1]}–{MONTH_SHORT[RM]} {RY}")

        ann_piv_reg = ann_reps.pivot_table(index="Region", columns="Month", values="Actual", aggfunc="sum", fill_value=0)
        for m in ann_months:
            if m not in ann_piv_reg.columns:
                ann_piv_reg[m] = 0
        ann_piv_reg = ann_piv_reg[ann_months]
        ann_global_m = ann_piv_reg.sum(axis=0)

        cdata_a2 = CategoryChartData()
        cdata_a2.categories = [MONTH_SHORT[m] for m in ann_months]
        for reg in ann_piv_reg.index:
            cdata_a2.add_series(str(reg), [float(v) for v in ann_piv_reg.loc[reg].tolist()])
        cdata_a2.add_series("Global Total", [float(v) for v in ann_global_m.tolist()])

        cf_a2 = sl.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, Inches(0.5), Inches(1.3), Inches(7.5), Inches(4.5), cdata_a2)
        chart_a2 = cf_a2.chart
        chart_a2.has_legend = True
        chart_a2.legend.position = XL_LEGEND_POSITION.BOTTOM

        ann_trend_tbl = [["Region", f"{ANNUAL_SHORT} Total", "Monthly Avg", "Peak Month", "% Share"]]
        tot_ann_all = ann_piv_reg.values.sum()
        for reg in ann_piv_reg.index:
            r_tot = ann_piv_reg.loc[reg].sum()
            r_avg = r_tot / len(ann_months) if len(ann_months) > 0 else 0
            peak_m = MONTH_SHORT[ann_piv_reg.loc[reg].idxmax()]
            sh = (r_tot / tot_ann_all) if tot_ann_all > 0 else 0
            ann_trend_tbl.append([str(reg), fmt_num(r_tot), fmt_num(r_avg), peak_m, fmt_pct(sh)])
        g_avg = tot_ann_all / len(ann_months) if len(ann_months) > 0 else 0
        g_peak = MONTH_SHORT[ann_global_m.idxmax()]
        ann_trend_tbl.append(["Global Total", fmt_num(tot_ann_all), fmt_num(g_avg), g_peak, "100.0%"])

        add_table(sl, Inches(8.2), Inches(1.3), Inches(4.6), Inches(3.2), ann_trend_tbl,
                  col_widths=[Inches(1.3), Inches(0.9), Inches(0.9), Inches(0.8), Inches(0.7)])

        cbox2 = sl.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(8.2), Inches(4.8), Inches(4.6), Inches(1.9))
        cbox2.fill.solid()
        cbox2.fill.fore_color.rgb = RGBColor(0xEB, 0xF5, 0xFB)
        cbox2.line.color.rgb = BLUE
        add_text_box(sl, Inches(8.4), Inches(4.85), Inches(4.2), Inches(0.3), f"{ANNUAL_SHORT} RUN-RATE & MOMENTUM", font_size=10, bold=True, color=NAVY)
        start_v = ann_global_m[ann_months[0]]
        end_v = ann_global_m[ann_months[-1]]
        tot_growth = ((end_v - start_v) / start_v) if start_v > 0 else 0
        t_text2 = (f"• Cumulative period volume reached {fmt_num(tot_ann_all)} bottles across {len(ann_months)} months.\n"
                   f"• Global average monthly run-rate stands at {fmt_num(g_avg)} bottles/month.\n"
                   f"• Period expansion from {fmt_num(start_v)} ({MONTH_SHORT[ann_months[0]]}) to {fmt_num(end_v)} ({MONTH_SHORT[ann_months[-1]]}) ({fmt_pct(tot_growth)} net progression).\n"
                   f"• Peak month was {g_peak} with {fmt_num(ann_global_m.max())} bottles.")
        add_text_box(sl, Inches(8.4), Inches(5.15), Inches(4.2), Inches(1.5), t_text2, font_size=8.5, color=DKGRAY)
        add_footer(sl, slide_num)
        print(f"  ✓ Slide {slide_num}: {period_title} — Volume Trends")

        # ── Annual Slide 3: Sales & Collections per Region & Globally ──
        slide_num += 1
        sl = add_blank_slide()
        add_title_bar(sl, f"{period_title} — Sales & Collections ({ANNUAL_SHORT})",
                      f"YTD Revenue Realization, Collection Rates & Receivables ({MONTH_SHORT[1]}–{MONTH_SHORT[RM]} {RY})")

        ann_coll = collections_raw[(collections_raw["Year"] == RY) & (collections_raw["Month"].isin(ann_months))] if len(collections_raw) > 0 else pd.DataFrame()
        if len(ann_coll) > 0:
            ann_coll_reg = ann_coll.groupby("Region").agg(Sales=("Sales", "sum"), Collections=("Collections", "sum")).reset_index()
            ann_coll_reg["Rate"] = np.where(ann_coll_reg["Sales"] > 0, ann_coll_reg["Collections"] / ann_coll_reg["Sales"], 0.0)
            ann_coll_reg["Aged_AR"] = ann_coll_reg["Sales"] - ann_coll_reg["Collections"]

            cdata_a3 = CategoryChartData()
            cdata_a3.categories = ann_coll_reg["Region"].tolist() + ["Global Total"]
            tot_ann_s = ann_coll_reg["Sales"].sum()
            tot_ann_c = ann_coll_reg["Collections"].sum()
            cdata_a3.add_series(f"{ANNUAL_SHORT} Sales", [float(v) for v in ann_coll_reg["Sales"].tolist()] + [float(tot_ann_s)])
            cdata_a3.add_series(f"{ANNUAL_SHORT} Collections", [float(v) for v in ann_coll_reg["Collections"].tolist()] + [float(tot_ann_c)])

            cf_a3 = sl.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, Inches(0.5), Inches(1.3), Inches(7.2), Inches(4.4), cdata_a3)
            chart_a3 = cf_a3.chart
            chart_a3.has_legend = True
            chart_a3.legend.position = XL_LEGEND_POSITION.BOTTOM
            plot_a3 = chart_a3.plots[0]
            plot_a3.series[0].format.fill.solid()
            plot_a3.series[0].format.fill.fore_color.rgb = BLUE
            plot_a3.series[1].format.fill.solid()
            plot_a3.series[1].format.fill.fore_color.rgb = TEAL

            ann_coll_tbl = [["Region", "YTD Sales", "YTD Collections", "Coll %", "Aged AR", "Health"]]
            for _, row in ann_coll_reg.iterrows():
                health = "ALIGNED" if row["Rate"] >= 0.85 else ("MONITOR" if row["Rate"] >= 0.70 else "URGENT")
                ann_coll_tbl.append([str(row["Region"]), fmt_num(row["Sales"]), fmt_num(row["Collections"]), fmt_pct(row["Rate"]), fmt_num(row["Aged_AR"]), health])
            g_ann_rate = (tot_ann_c / tot_ann_s) if tot_ann_s > 0 else 0
            g_ann_health = "ALIGNED" if g_ann_rate >= 0.85 else ("MONITOR" if g_ann_rate >= 0.70 else "URGENT")
            ann_coll_tbl.append(["Global Total", fmt_num(tot_ann_s), fmt_num(tot_ann_c), fmt_pct(g_ann_rate), fmt_num(tot_ann_s - tot_ann_c), g_ann_health])

            add_table(sl, Inches(7.9), Inches(1.3), Inches(4.9), Inches(3.2), ann_coll_tbl,
                      col_widths=[Inches(1.2), Inches(0.8), Inches(0.8), Inches(0.6), Inches(0.8), Inches(0.7)])

            g_ann_coll_status = GREEN if g_ann_rate >= 0.85 else (GOLD if g_ann_rate >= 0.70 else RED)
            add_kpi_card(sl, Inches(0.5), Inches(5.8), Inches(2.9), Inches(1.0), f"{ANNUAL_SHORT} Total Sales", fmt_num(tot_ann_s), BLUE, "Cumulative Revenue")
            add_kpi_card(sl, Inches(3.6), Inches(5.8), Inches(2.9), Inches(1.0), f"{ANNUAL_SHORT} Collections", fmt_num(tot_ann_c), TEAL, "Realized Cash Inflow")
            add_kpi_card(sl, Inches(6.7), Inches(5.8), Inches(3.2), Inches(1.0), "Cumulative Collection %", fmt_pct(g_ann_rate), g_ann_coll_status, "Target: ≥ 85.0%")
            add_kpi_card(sl, Inches(10.1), Inches(5.8), Inches(2.7), Inches(1.0), "Cumulative Receivables", fmt_num(tot_ann_s - tot_ann_c), RED if (tot_ann_s - tot_ann_c) > 0 else GREEN, f"AR % of Sales: {fmt_pct((tot_ann_s - tot_ann_c) / tot_ann_s if tot_ann_s > 0 else 0)}")
        else:
            add_text_box(sl, Inches(2.0), Inches(3.0), Inches(9.0), Inches(1.0), f"No Collections Data Available for {ANNUAL_SHORT}", font_size=16, color=DKGRAY, alignment=PP_ALIGN.CENTER)

        add_footer(sl, slide_num)
        print(f"  ✓ Slide {slide_num}: {period_title} — Sales & Collections")

        # ── Annual Slide 4: Global & Regional SKU Performance ──────
        slide_num += 1
        sl = add_blank_slide()
        add_title_bar(sl, f"{period_title} — Global & Regional SKU Performance ({ANNUAL_SHORT})",
                      f"Cumulative Product Volumes, Speed & Regional Footprint ({MONTH_SHORT[1]}–{MONTH_SHORT[RM]} {RY})")

        ann_sku = sku_raw[(sku_raw["Year"] == RY) & (sku_raw["Month"].isin(ann_months))]
        ann_sku_tot = ann_sku.groupby("SKU")["Volume"].sum().reset_index().sort_values("Volume", ascending=False).reset_index(drop=True)
        ann_sku_piv = ann_sku.pivot_table(index="SKU", columns="Region", values="Volume", aggfunc="sum", fill_value=0)
        for reg in reg_list:
            if reg not in ann_sku_piv.columns:
                ann_sku_piv[reg] = 0
        ann_sku_piv = ann_sku_piv[reg_list]
        ann_sku_merged = ann_sku_tot.merge(ann_sku_piv, on="SKU", how="left")

        cdata_a4 = CategoryChartData()
        top_ann_sku_chart = ann_sku_merged.head(8)
        cdata_a4.categories = [str(s)[:14] for s in top_ann_sku_chart["SKU"].tolist()]
        cdata_a4.add_series(f"{ANNUAL_SHORT} Volume", [float(v) for v in top_ann_sku_chart["Volume"].tolist()])

        cf_a4 = sl.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, Inches(0.5), Inches(1.3), Inches(6.8), Inches(4.3), cdata_a4)
        chart_a4 = cf_a4.chart
        chart_a4.has_legend = False
        plot_a4 = chart_a4.plots[0]
        plot_a4.series[0].format.fill.solid()
        plot_a4.series[0].format.fill.fore_color.rgb = BLUE

        tot_ann_sku_vol = ann_sku_tot["Volume"].sum()
        ann_sku_tbl = [["SKU", "Speed"] + reg_list + [f"{ANNUAL_SHORT} Total", "% Share"]]
        for _, row in ann_sku_merged.head(10).iterrows():
            v = row["Volume"]
            sh = (v / tot_ann_sku_vol) if tot_ann_sku_vol > 0 else 0
            speed = "FAST" if sh >= 0.15 else ("NORMAL" if sh >= 0.05 else "SLOW")
            ann_sku_tbl.append([str(row["SKU"])[:14], speed] + [fmt_num(row[r]) for r in reg_list] + [fmt_num(v), fmt_pct(sh)])

        add_table(sl, Inches(7.5), Inches(1.3), Inches(5.3), Inches(4.3), ann_sku_tbl,
                  col_widths=[Inches(1.4), Inches(0.7)] + [Inches(0.7) for _ in reg_list] + [Inches(0.9), Inches(0.6)])

        top_ann_sku = ann_sku_tot.iloc[0]["SKU"] if len(ann_sku_tot) > 0 else "N/A"
        top_ann_sku_v = ann_sku_tot.iloc[0]["Volume"] if len(ann_sku_tot) > 0 else 0
        top_ann_sku_sh = (top_ann_sku_v / tot_ann_sku_vol) if tot_ann_sku_vol > 0 else 0

        add_kpi_card(sl, Inches(0.5), Inches(5.8), Inches(2.9), Inches(1.0), f"{ANNUAL_SHORT} SKU Volume", fmt_num(tot_ann_sku_vol), BLUE, f"Across {len(ann_sku_tot)} Active SKUs")
        add_kpi_card(sl, Inches(3.6), Inches(5.8), Inches(2.9), Inches(1.0), "Flagship SKU", str(top_ann_sku)[:16], TEAL, f"Vol: {fmt_num(top_ann_sku_v)} ({fmt_pct(top_ann_sku_sh)})")
        add_kpi_card(sl, Inches(6.7), Inches(5.8), Inches(3.2), Inches(1.0), "Portfolio Concentration", fmt_pct(ann_sku_tot.head(3)["Volume"].sum() / tot_ann_sku_vol if tot_ann_sku_vol > 0 else 0), GOLD, "Top 3 Products Volume %")
        add_kpi_card(sl, Inches(10.1), Inches(5.8), Inches(2.7), Inches(1.0), "Regional Footprint", f"{len(reg_list)} Regions", GREEN, "100% SKU Coverage")
        add_footer(sl, slide_num)
        print(f"  ✓ Slide {slide_num}: {period_title} — SKU Performance")

    # ════════════════════════════════════════════════════════════
    # SLIDES 14-15: COLLECTIONS OVERVIEW (Conditional)
    # ════════════════════════════════════════════════════════════
    if len(collections_raw) > 0 and "collections_qtd_rep" in dir():
        # ── SLIDE 14A: Sales vs Collections Graph Across All Reps ──
        slide_num += 1
        sl = add_blank_slide()
        add_title_bar(sl, "Collections Overview — Sales vs Collections Graph",
                      f"Sales vs Collections by Rep Across All Reps — {QUARTER_LABEL}")

        coll_perf = calc_rep_collection_performance()
        if len(coll_perf) > 0:
            coll_chart_df = coll_perf.sort_values("QTD_Sales", ascending=False).reset_index(drop=True)

            chart_data = CategoryChartData()
            chart_data.categories = [str(r) for r in coll_chart_df["Rep"].tolist()]
            chart_data.add_series("QTD Sales", [float(v) for v in coll_chart_df["QTD_Sales"].tolist()])
            chart_data.add_series("QTD Collections", [float(v) for v in coll_chart_df["QTD_Collections"].tolist()])

            chart_frame = sl.shapes.add_chart(
                XL_CHART_TYPE.COLUMN_CLUSTERED, Inches(0.5), Inches(1.3),
                Inches(12.33), Inches(4.3), chart_data
            )
            chart = chart_frame.chart
            chart.has_legend = True
            chart.legend.position = XL_LEGEND_POSITION.BOTTOM
            chart.legend.font.size = Pt(9)
            chart.legend.font.name = "Arial"

            plot = chart.plots[0]
            plot.gap_width = 80
            plot.series[0].format.fill.solid()
            plot.series[0].format.fill.fore_color.rgb = BLUE
            plot.series[1].format.fill.solid()
            plot.series[1].format.fill.fore_color.rgb = TEAL

            cat_axis = chart.category_axis
            cat_axis.tick_labels.font.size = Pt(8)
            cat_axis.tick_labels.font.name = "Arial"
            val_axis = chart.value_axis
            val_axis.tick_labels.font.size = Pt(8)
            val_axis.tick_labels.font.name = "Arial"
            val_axis.tick_labels.number_format = "#,##0"

            # Global summary KPI cards at bottom
            global_coll_rate = (total_qtd_coll / total_qtd_sales) if total_qtd_sales > 0 else 0
            aged_total = total_qtd_sales - total_qtd_coll
            coll_card_status = GREEN if global_coll_rate >= 0.85 else (GOLD if global_coll_rate >= 0.70 else RED)

            add_kpi_card(sl, Inches(0.5), Inches(5.8), Inches(2.9), Inches(1.0), f"{QUARTER_LABEL} Total Sales", fmt_num(total_qtd_sales), BLUE, "Total Invoiced Revenue")
            add_kpi_card(sl, Inches(3.6), Inches(5.8), Inches(2.9), Inches(1.0), "Total Collections", fmt_num(total_qtd_coll), TEAL, "Total Realized Cash")
            add_kpi_card(sl, Inches(6.7), Inches(5.8), Inches(3.2), Inches(1.0), "Global Collection Rate", fmt_pct(global_coll_rate), coll_card_status, "Target: ≥ 85.0%")
            add_kpi_card(sl, Inches(10.1), Inches(5.8), Inches(2.7), Inches(1.0), "Aged Receivables", fmt_num(aged_total), RED if aged_total > 0 else GREEN, f"AR %: {fmt_pct(aged_total / total_qtd_sales if total_qtd_sales > 0 else 0)}")

        add_footer(sl, slide_num)
        print("  ✓ Slide 14A: Collections Overview — Sales vs Collections Graph")

        # ── SLIDE 14B: Rep Collections Performance (Side-by-Side Tables)
        slide_num += 1
        sl = add_blank_slide()
        add_title_bar(sl, "Collections Overview — Rep Collections Performance",
                      f"Full Sales Force Collection Rates & Aged Receivables — {QUARTER_LABEL}")

        if len(coll_perf) > 0:
            n_coll_reps = len(coll_chart_df)
            coll_mid = (n_coll_reps + 1) // 2
            col_w_coll = [Inches(0.55), Inches(1.5), Inches(1.1), Inches(0.95), Inches(0.75), Inches(0.55), Inches(0.55)]

            tbl_coll_left = [["Rank", "Rep", "Region", "QTD Sales", "QTD Coll", "Coll %", "Aged AR"]]
            for rank, (_, row) in enumerate(coll_chart_df.iloc[:coll_mid].iterrows(), 1):
                tbl_coll_left.append([
                    str(rank), str(row["Rep"])[:15], str(row.get("Region", ""))[:12],
                    fmt_num(row["QTD_Sales"]), fmt_num(row["QTD_Collections"]),
                    fmt_pct(row["QTD_Rate"]), fmt_num(row["Aged_Receivables"])
                ])
            add_table(sl, Inches(0.5), Inches(1.3), Inches(5.95), Inches(5.4), tbl_coll_left, col_widths=col_w_coll)

            tbl_coll_right = [["Rank", "Rep", "Region", "QTD Sales", "QTD Coll", "Coll %", "Aged AR"]]
            for rank_offset, (_, row) in enumerate(coll_chart_df.iloc[coll_mid:].iterrows(), 1):
                rank = coll_mid + rank_offset
                tbl_coll_right.append([
                    str(rank), str(row["Rep"])[:15], str(row.get("Region", ""))[:12],
                    fmt_num(row["QTD_Sales"]), fmt_num(row["QTD_Collections"]),
                    fmt_pct(row["QTD_Rate"]), fmt_num(row["Aged_Receivables"])
                ])
            add_table(sl, Inches(6.88), Inches(1.3), Inches(5.95), Inches(5.4), tbl_coll_right, col_widths=col_w_coll)

        add_footer(sl, slide_num)
        print("  ✓ Slide 14B: Collections Overview — Rep Collections Performance (Side-by-Side)")

        # ── SLIDE 15: Collections Deficit & Trend ──────────────
        slide_num += 1
        sl = add_blank_slide()
        add_title_bar(sl, "Collections Trend Analysis",
                      "MoM Collection Trends & Alert Status")

        trend_df = calc_collection_trend_analysis()
        if len(trend_df) > 0:
            trend_tbl = [["Rep", "Region", "Sales Growth", "Coll Growth", "Divergence", "Alert"]]
            for _, row in trend_df.iterrows():
                trend_tbl.append([
                    str(row["Rep"]),
                    str(row["Region"]),
                    fmt_pct(row["Sales_Growth"]),
                    fmt_pct(row["Collections_Growth"]),
                    fmt_pct(row["Divergence"]),
                    str(row["Alert"]),
                ])
            add_table(sl, Inches(0.5), Inches(1.3), Inches(12.3), Inches(5.0),
                      trend_tbl,
                      col_widths=[Inches(2.2), Inches(1.8), Inches(1.8), Inches(1.8),
                                  Inches(1.8), Inches(2.9)])

            # Alert summary
            n_warning = len(trend_df[trend_df["Alert"].str.contains("⚠")])
            n_aligned = len(trend_df[trend_df["Alert"].str.contains("ALIGNED")])
            n_outpacing = len(trend_df[trend_df["Alert"].str.contains("OUTPACING")])
            add_text_box(sl, Inches(0.5), Inches(6.5), Inches(12), Inches(0.4),
                         f"⚠ Warning: {n_warning} reps  |  ✓ Outpacing: {n_outpacing} reps  |  → Aligned: {n_aligned} reps",
                         font_size=10, bold=True, color=NAVY)

        add_footer(sl, slide_num)
        print("  ✓ Slide 15: Collections Trends")

    # ════════════════════════════════════════════════════════════
    # SLIDE 16 (CONDITIONAL): COLLECTIONS ACTION PLAN
    # ════════════════════════════════════════════════════════════
    if len(collections_raw) > 0 and "collections_qtd_rep" in dir():
        slide_num += 1
        sl = add_blank_slide()
        add_title_bar(sl, "Collections Action Plan",
                      "Priority Recovery Accounts & Recommended Actions")

        coll_perf = calc_rep_collection_performance()
        if len(coll_perf) > 0:
            # Bottom performers by collection rate
            bottom_coll = coll_perf.tail(8).sort_values("QTD_Rate", ascending=True)

            action_data = [["Priority", "Rep", "Region", "QTD Sales", "QTD Collections",
                            "Collection Rate", "Aged AR", "Action"]]
            for idx, (_, row) in enumerate(bottom_coll.iterrows(), 1):
                rate = row["QTD_Rate"]
                if rate < 0.5:
                    action = "IMMEDIATE — COD only"
                elif rate < 0.7:
                    action = "URGENT — Tighten credit"
                elif rate < 0.85:
                    action = "MONITOR — Set targets"
                else:
                    action = "MAINTAIN"

                action_data.append([
                    str(idx),
                    str(row["Rep"]),
                    str(row["Region"]),
                    fmt_num(row["QTD_Sales"]),
                    fmt_num(row["QTD_Collections"]),
                    fmt_pct(rate),
                    fmt_num(row["Aged_Receivables"]),
                    action,
                ])
            add_table(sl, Inches(0.5), Inches(1.3), Inches(12.3), Inches(4.5),
                      action_data,
                      col_widths=[Inches(0.7), Inches(2.0), Inches(1.5), Inches(1.5),
                                  Inches(1.8), Inches(1.5), Inches(1.5), Inches(1.8)])

            # Suggested actions box
            actions_box = sl.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE,
                                              Inches(0.5), Inches(6.0), Inches(12.3), Inches(1.2))
            actions_box.fill.solid()
            actions_box.fill.fore_color.rgb = RGBColor(0xFD, 0xF2, 0xE9)
            actions_box.line.color.rgb = RGBColor(0xE8, 0x9C, 0x5E)
            actions_box.line.width = Pt(1)

            add_text_box(sl, Inches(0.7), Inches(6.05), Inches(11.8), Inches(0.25),
                         "RECOMMENDED MANAGEMENT ACTIONS", font_size=9, bold=True, color=NAVY)
            actions_text = (
                "1. Reps below 70% collection rate: Switch non-paying distributors to COD immediately.  "
                "2. Schedule weekly 1-on-1 reviews with bottom 3 collection performers.  "
                "3. Implement suggested collection % targets (see Excel Sheet 18) for next period."
            )
            add_text_box(sl, Inches(0.7), Inches(6.35), Inches(11.8), Inches(0.7),
                         actions_text, font_size=8, color=DKGRAY)

        add_footer(sl, slide_num)
        print("  ✓ Slide 16: Collections Action Plan")

        # ── SLIDE 17: Suggested Collection Targets ─────────────
        slide_num += 1
        sl = add_blank_slide()
        add_title_bar(sl, "Suggested Collection Targets",
                      "Collection % Targets for Reps Needing Improvement (Excel Sheet 18)")

        targets_df = calc_collection_targets()
        if len(targets_df) > 0:
            improve_reps = targets_df[targets_df["Incentive"] == "IMPROVE"].copy()
            if len(improve_reps) > 0:
                improve_reps = improve_reps.sort_values("Gap_to_Target", ascending=False)

                target_tbl = [["Rep", "Region", "Territory", "Current Rate", "Region Avg",
                               "Suggested Target", "Gap to Target", "Incentive", "Risk Factor"]]
                for _, row in improve_reps.iterrows():
                    target_tbl.append([
                        str(row["Rep"]),
                        str(row["Region"]),
                        str(row["Territory"]),
                        fmt_pct(row["Current_Rate"]),
                        fmt_pct(row["Region_Avg"]),
                        fmt_pct(row["Suggested_Target"]),
                        fmt_pct(row["Gap_to_Target"]),
                        str(row["Incentive"]),
                        str(row["Risk_Factor"]),
                    ])

                add_table(sl, Inches(0.5), Inches(1.3), Inches(12.3), Inches(4.5),
                          target_tbl,
                          col_widths=[Inches(2.0), Inches(1.5), Inches(1.4), Inches(1.2),
                                      Inches(1.2), Inches(1.5), Inches(1.2), Inches(1.1), Inches(1.2)])

                # Target rationale callout box
                info_box = sl.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE,
                                              Inches(0.5), Inches(6.0), Inches(12.3), Inches(1.2))
                info_box.fill.solid()
                info_box.fill.fore_color.rgb = RGBColor(0xEB, 0xF5, 0xFB)
                info_box.line.color.rgb = BLUE
                info_box.line.width = Pt(1)

                add_text_box(sl, Inches(0.7), Inches(6.05), Inches(11.8), Inches(0.25),
                             "TARGET SETTING RATIONALE (SEE EXCEL SHEET 18)", font_size=9, bold=True, color=NAVY)
                info_text = (
                    "1. Target Formula: Suggested Target = Region Peer Average (capped at 95%).  "
                    "2. Reps labeled 'IMPROVE' are currently underperforming their regional baseline.  "
                    "3. Closing these gaps will realign sales incentives with cash collection priorities."
                )
                add_text_box(sl, Inches(0.7), Inches(6.35), Inches(11.8), Inches(0.7),
                             info_text, font_size=8, color=DKGRAY)

        add_footer(sl, slide_num)
        print("  ✓ Slide 17: Suggested Collection Targets")

    # ════════════════════════════════════════════════════════════
    # FINAL SLIDE: CLOSING / NEXT STEPS
    # ════════════════════════════════════════════════════════════
    slide_num += 1
    sl = add_blank_slide()
    add_title_bar(sl, "Key Takeaways & Next Steps",
                  f"Management Recommendations — {REPORT_LABEL}")

    # Build dynamic insights
    risks = []
    opportunities = []
    actions = []

    # Volume analysis
    if mom_growth < -0.05:
        risks.append(f"Volume declined {fmt_pct(abs(mom_growth))} MoM — investigate root cause by territory")
    if mom_growth > 0.10:
        opportunities.append(f"Strong momentum (+{fmt_pct(mom_growth)} MoM) — sustain with territory expansion")

    # Distributor analysis
    if n_churned > n_onboarded:
        risks.append(f"Distributor churn ({n_churned}) exceeds onboarding ({n_onboarded}) — retention at risk")
        actions.append("Review churned accounts for recovery opportunities; assign reactivation targets per rep")

    if n_onboarded > 0:
        opportunities.append(f"{n_onboarded} new distributors onboarded — ensure strong onboarding support")

    # QTD pacing
    months_remaining = 3 - len(QTD_MONTHS)
    if qtd_ach < 0.7 and months_remaining > 0:
        risks.append(f"QTD achievement at {fmt_pct(qtd_ach)} — significant gap to close")
        actions.append(f"Intensify sales push: {months_remaining} month(s) remaining in quarter")
    elif qtd_ach >= 0.9:
        opportunities.append(f"QTD on track ({fmt_pct(qtd_ach)}) — opportunity to exceed target")

    # Collections
    if len(collections_raw) > 0 and "collections_qtd_rep" in dir():
        if total_qtd_sales > 0:
            global_coll_rate_val = total_qtd_coll / total_qtd_sales
            if global_coll_rate_val < 0.7:
                risks.append(f"Collection rate critically low at {fmt_pct(global_coll_rate_val)}")
                actions.append("Implement COD for distributors below 50% collection rate")
            elif global_coll_rate_val < 0.85:
                risks.append(f"Collection rate at {fmt_pct(global_coll_rate_val)} — below 85% target")
                actions.append("Set individual collection % targets and tie to rep incentives")

    # Default entries
    if not risks:
        risks.append("No critical risks identified this period")
    if not opportunities:
        opportunities.append("Continue current strategy; focus on consistency")
    if not actions:
        actions.append("Maintain monitoring cadence; review progress next month")

    # Layout: 3 columns
    col_w = Inches(3.8)
    col_gap = Inches(0.4)
    col_start = Inches(0.5)
    content_top = Inches(1.5)
    section_h = Inches(5.0)

    # Risks column
    risk_box = sl.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE,
                                   col_start, content_top, col_w, section_h)
    risk_box.fill.solid()
    risk_box.fill.fore_color.rgb = RGBColor(0xFD, 0xEB, 0xEB)
    risk_box.line.color.rgb = RED
    risk_box.line.width = Pt(1.5)

    add_text_box(sl, col_start + Inches(0.2), content_top + Inches(0.15),
                 col_w - Inches(0.4), Inches(0.3),
                 "⚠  KEY RISKS", font_size=12, bold=True, color=RED)
    risk_y = content_top + Inches(0.55)
    for r in risks:
        add_text_box(sl, col_start + Inches(0.2), risk_y,
                     col_w - Inches(0.4), Inches(0.6),
                     f"• {r}", font_size=9, color=DKGRAY)
        risk_y += Inches(0.55)

    # Opportunities column
    opp_start = col_start + col_w + col_gap
    opp_box = sl.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE,
                                  opp_start, content_top, col_w, section_h)
    opp_box.fill.solid()
    opp_box.fill.fore_color.rgb = RGBColor(0xEB, 0xF8, 0xEF)
    opp_box.line.color.rgb = GREEN
    opp_box.line.width = Pt(1.5)

    add_text_box(sl, opp_start + Inches(0.2), content_top + Inches(0.15),
                 col_w - Inches(0.4), Inches(0.3),
                 "📈  OPPORTUNITIES", font_size=12, bold=True, color=GREEN)
    opp_y = content_top + Inches(0.55)
    for o in opportunities:
        add_text_box(sl, opp_start + Inches(0.2), opp_y,
                     col_w - Inches(0.4), Inches(0.6),
                     f"• {o}", font_size=9, color=DKGRAY)
        opp_y += Inches(0.55)

    # Actions column
    act_start = opp_start + col_w + col_gap
    act_box = sl.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE,
                                  act_start, content_top, col_w, section_h)
    act_box.fill.solid()
    act_box.fill.fore_color.rgb = RGBColor(0xEB, 0xF0, 0xFD)
    act_box.line.color.rgb = BLUE
    act_box.line.width = Pt(1.5)

    add_text_box(sl, act_start + Inches(0.2), content_top + Inches(0.15),
                 col_w - Inches(0.4), Inches(0.3),
                 "✅  RECOMMENDED ACTIONS", font_size=12, bold=True, color=BLUE)
    act_y = content_top + Inches(0.55)
    for a in actions:
        add_text_box(sl, act_start + Inches(0.2), act_y,
                     col_w - Inches(0.4), Inches(0.6),
                     f"• {a}", font_size=9, color=DKGRAY)
        act_y += Inches(0.55)

    add_footer(sl, slide_num)
    print(f"  ✓ Slide {slide_num}: Closing / Next Steps")

    # ── Save PPTX ──────────────────────────────────────────────
    pptx_filename = f"Sales_Presentation_{MONTH_NAMES[RM]}_{RY}.pptx"
    pptx_path = os.path.join(CONFIG["output_dir"], pptx_filename)
    prs.save(pptx_path)

    print(f"\n✅  PPTX Presentation saved: {pptx_path}")
    print(f"    Total slides: {slide_num}")
    print(f"    Collections slides: {'Included' if len(collections_raw) > 0 else 'Skipped (no data)'}")
