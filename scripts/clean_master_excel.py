"""
Audit and clean Territory & Distributor name variations in master_sales_data.xlsx
without deleting or altering historical sales rep assignments.

Workflow:
  1. Generate a human-reviewable workbook:
       python3 scripts/clean_master_excel.py --generate-review \
         --input "/path/to/master_sales_data.xlsx" \
         --output "/path/to/distributor_cleanup_review.xlsx"

  2. Review `1_Territory_Mapping` and `2_Distributor_Mapping`:
       - Set `Approve (Y/N)` to `Y` for rows to standardize (or `N`/blank to skip).
       - Edit `Canonical_Name` / `Canonical_Territory` as desired.

  3. Preview (--dry-run) or apply approved changes (creates timestamped backup first):
       python3 scripts/clean_master_excel.py --apply-review \
         --input "/path/to/master_sales_data.xlsx" \
         --review "/path/to/distributor_cleanup_review.xlsx" \
         --dry-run
"""

import argparse
from collections import defaultdict
from datetime import datetime
from difflib import SequenceMatcher
import os
import re
import shutil
from typing import Any, Dict, List, Optional, Set, Tuple

import openpyxl
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
import pandas as pd

REGION_MAP = {
    "WESTERN": "Western Kenya",
    "EASTERN": "Eastern Kenya",
    "CENTRAL": "Central",
}

GENERIC_SUFFIX_TOKENS = {
    "wines",
    "wine",
    "spirits",
    "spirit",
    "distributors",
    "distributor",
    "dist",
    "enterprises",
    "enterprise",
    "ltd",
    "limited",
    "stores",
    "store",
    "shop",
    "liquor",
    "tavern",
    "bar",
}

OBVIOUS_TERRITORY_RENAMES = {
    ("Central", "Central"): "Nyeri/Kirinyaga/Embu",
    ("Central", "Lower Muranga/Thika"): "Muranga/Thika",
    ("Central", "Meru/Isiolo"): "Meru/Isiolo/Tharaka Nithi",
}


def normalize_region(value: Any) -> str:
    if value is None or (isinstance(value, float) and pd.isna(value)):
        return "Unassigned"
    raw = str(value).strip().upper()
    if raw in ("", "NAN", "NONE"):
        return "Unassigned"
    for key, mapped in REGION_MAP.items():
        if key in raw:
            return mapped
    return raw.title()


def normalize_territory(value: Any) -> str:
    if value is None or (isinstance(value, float) and pd.isna(value)):
        return ""
    s = re.sub(r"\s+", " ", str(value).strip())
    if s.lower() in ("", "nan", "none"):
        return ""
    s = re.sub(r"\s*/\s*", "/", s)
    return s.title()


def normalize_rep(value: Any) -> str:
    if value is None or (isinstance(value, float) and pd.isna(value)):
        return ""
    s = re.sub(r"\s+", " ", str(value).strip())
    if s.lower() in ("", "nan", "none"):
        return ""
    s = re.sub(r"\s*/\s*", "/", s)
    return s.title()


def clean_display_name(value: Any) -> str:
    if value is None or (isinstance(value, float) and pd.isna(value)):
        return ""
    s = re.sub(r"\s+", " ", str(value).strip())
    if s.lower() in ("", "nan", "none"):
        return ""
    return s


def safe_int(value: Any, default: int = 0) -> int:
    num = pd.to_numeric(value, errors="coerce")
    if pd.isna(num):
        return default
    return int(round(float(num)))


def safe_float(value: Any, default: float = 0.0) -> float:
    num = pd.to_numeric(value, errors="coerce")
    if pd.isna(num):
        return default
    return float(num)


def punct_key(name: str) -> str:
    """Case/whitespace/punctuation-insensitive key."""
    s = re.sub(r"[-_().'\"/&,]+", " ", name.lower())
    s = re.sub(r"\s+", " ", s).strip()
    return s


def core_tokens(name: str) -> List[str]:
    """Tokens with punctuation stripped and trailing generic business words removed."""
    tokens = punct_key(name).split()
    filtered = [t for t in tokens if t not in GENERIC_SUFFIX_TOKENS]
    return filtered if filtered else tokens


def core_key(name: str) -> str:
    return " ".join(core_tokens(name))


def fmt_timeline(rep_months: Dict[str, Set[str]]) -> Tuple[str, str, str]:
    """Returns (first_rep, latest_rep, timeline_str) sorted chronologically."""
    if not rep_months:
        return "", "", ""
    ordered = sorted(
        rep_months.items(),
        key=lambda kv: (min(kv[1]) if kv[1] else "9999-99", max(kv[1]) if kv[1] else "9999-99", kv[0]),
    )
    parts: List[str] = []
    for rep, ms in ordered:
        valid = sorted(m for m in ms if m)
        if valid:
            rng = valid[0] if valid[0] == valid[-1] else f"{valid[0]}..{valid[-1]}"
            parts.append(f"{rep} ({rng})")
        else:
            parts.append(rep)
    first_rep = ordered[0][0]
    latest_ordered = sorted(
        rep_months.items(),
        key=lambda kv: (max(kv[1]) if kv[1] else "", kv[0]),
    )
    latest_rep = latest_ordered[-1][0]
    return first_rep, latest_rep, " -> ".join(parts)


def style_sheet(
    ws: openpyxl.worksheet.worksheet.Worksheet,
    header_fill: PatternFill,
    header_font: Font,
    max_col_width: int = 52,
) -> None:
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions
    for cell in ws[1]:
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    ws.row_dimensions[1].height = 24

    for col_idx in range(1, ws.max_column + 1):
        col_letter = get_column_letter(col_idx)
        max_len = 10
        for row_idx in range(1, ws.max_row + 1):
            val = ws.cell(row=row_idx, column=col_idx).value
            if val is not None:
                for line in str(val).split("\n"):
                    max_len = max(max_len, len(line) + 3)
        ws.column_dimensions[col_letter].width = min(max_len, max_col_width)


def build_territory_rows(xl: Dict[str, pd.DataFrame]) -> List[Dict[str, Any]]:
    info: Dict[Tuple[str, str], Dict[str, Any]] = {}

    for sheet_name, df in xl.items():
        cols = {str(c).strip(): c for c in df.columns}
        if "Territory" not in cols or "Region" not in cols:
            continue
        for _, row in df.iterrows():
            raw_t = clean_display_name(row.get(cols["Territory"]))
            if not raw_t:
                continue
            reg = normalize_region(row.get(cols["Region"]))
            norm_t = normalize_territory(raw_t)
            key = (reg, norm_t)
            entry = info.setdefault(
                key,
                {
                    "region": reg,
                    "norm_territory": norm_t,
                    "raw_spellings": set(),
                    "sheets": set(),
                    "months": set(),
                    "reps": set(),
                    "row_count": 0,
                },
            )
            entry["raw_spellings"].add(raw_t)
            entry["sheets"].add(sheet_name)
            entry["row_count"] += 1
            if "Year" in cols and "Month" in cols:
                y = safe_int(row.get(cols["Year"]))
                m = safe_int(row.get(cols["Month"]))
                if y > 0 and 1 <= m <= 12:
                    entry["months"].add(f"{y}-{m:02d}")
            if "Rep" in cols:
                rep = normalize_rep(row.get(cols["Rep"]))
                if rep:
                    entry["reps"].add(rep)

    rows: List[Dict[str, Any]] = []
    for (reg, norm_t), entry in sorted(info.items()):
        ms = sorted(entry["months"])
        date_range = f"{ms[0]}..{ms[-1]}" if ms else ""
        suggested = OBVIOUS_TERRITORY_RENAMES.get((reg, norm_t), norm_t)
        is_rename = suggested != norm_t
        note = ""
        if is_rename:
            note = "Same rep renamed territory in Oct 2026; safe to unify"
        elif reg == "Central" and norm_t == "Embu/Tharaka":
            note = "Historical territory (Douglas Githinji through Sep 2026); keep separate or choose target"
        elif reg == "Eastern Kenya" and norm_t in ("Kajiado", "Msa Road", "Kajiado/Msa Rd"):
            note = "Historical split/merged territories (Perminus/Zachariah -> Phoebi); review before merging"

        rows.append(
            {
                "Region": reg,
                "Normalized_Territory": norm_t,
                "Raw_Spellings": " | ".join(sorted(entry["raw_spellings"])),
                "Sheets": ", ".join(sorted(entry["sheets"])),
                "Date_Range": date_range,
                "Reps": ", ".join(sorted(entry["reps"])),
                "Row_Count": entry["row_count"],
                "Canonical_Territory": suggested,
                "Approve (Y/N)": "Y" if is_rename else "",
                "Notes": note,
            }
        )
    return rows


def collect_distributor_stats(
    xl: Dict[str, pd.DataFrame],
) -> Tuple[
    Dict[Tuple[str, str], Dict[str, Any]],
    List[Dict[str, Any]],
]:
    """Collect per-(Region, display_name) stats and same-month multi-rep overlaps."""
    variants: Dict[Tuple[str, str], Dict[str, Any]] = {}
    same_month_tracker: Dict[
        Tuple[str, str, int, int, str], List[Dict[str, Any]]
    ] = defaultdict(list)

    for sheet_name in ("Dealer_Data", "Distributor_Collections"):
        if sheet_name not in xl:
            continue
        df = xl[sheet_name].copy()
        df.columns = [str(c).strip() for c in df.columns]

        for _, row in df.iterrows():
            raw_dist = clean_display_name(row.get("Distributor"))
            if not raw_dist:
                continue
            disp = raw_dist.title()
            reg = normalize_region(row.get("Region"))
            terr = normalize_territory(row.get("Territory")) or "Unassigned"
            rep = normalize_rep(row.get("Rep")) or "Unassigned"
            y = safe_int(row.get("Year"))
            m = safe_int(row.get("Month"))
            ym = f"{y}-{m:02d}" if y > 0 and 1 <= m <= 12 else ""

            key = (reg, disp)
            entry = variants.setdefault(
                key,
                {
                    "region": reg,
                    "display_name": disp,
                    "raw_spellings": set(),
                    "sheets": set(),
                    "territories": set(),
                    "reps": set(),
                    "rep_months": defaultdict(set),
                    "months": set(),
                    "active_months": set(),
                    "latest_dealer_ym": "",
                    "row_count": 0,
                    "dealer_rows": 0,
                    "collection_rows": 0,
                    "total_cases": 0.0,
                    "total_collections": 0.0,
                },
            )
            entry["raw_spellings"].add(raw_dist)
            entry["sheets"].add(sheet_name)
            entry["territories"].add(terr)
            entry["reps"].add(rep)
            entry["rep_months"][rep].add(ym)
            if ym:
                entry["months"].add(ym)
            entry["row_count"] += 1

            if sheet_name == "Dealer_Data":
                entry["dealer_rows"] += 1
                actual = safe_float(row.get("Actual"))
                target = safe_float(row.get("Target"))
                entry["total_cases"] += actual
                if actual > 0 and ym:
                    entry["active_months"].add(ym)
                if ym and ym > entry["latest_dealer_ym"]:
                    entry["latest_dealer_ym"] = ym
                if y > 0 and 1 <= m <= 12:
                    same_month_tracker[(reg, punct_key(disp), y, m, sheet_name)].append(
                        {
                            "rep": rep,
                            "territory": terr,
                            "distributor": disp,
                            "metric1": target,
                            "metric2": actual,
                        }
                    )
            else:
                entry["collection_rows"] += 1
                sales_kes = safe_float(row.get("Sales"))
                col_kes = safe_float(row.get("Collections"))
                entry["total_collections"] += col_kes
                if y > 0 and 1 <= m <= 12:
                    same_month_tracker[(reg, punct_key(disp), y, m, sheet_name)].append(
                        {
                            "rep": rep,
                            "territory": terr,
                            "distributor": disp,
                            "metric1": sales_kes,
                            "metric2": col_kes,
                        }
                    )

    overlaps: List[Dict[str, Any]] = []
    for (reg, _pk, y, m, sheet_name), items in sorted(same_month_tracker.items()):
        unique_reps = {it["rep"] for it in items}
        if len(unique_reps) <= 1:
            continue
        for it in items:
            overlaps.append(
                {
                    "Region": reg,
                    "Sheet": sheet_name,
                    "Year": y,
                    "Month": m,
                    "Distributor_Variant": it["distributor"],
                    "Territory": it["territory"],
                    "Rep": it["rep"],
                    "Target_or_Billed": round(it["metric1"], 2),
                    "Actual_or_Collected": round(it["metric2"], 2),
                }
            )

    return variants, overlaps


def cluster_region_distributors(
    region_entries: List[Dict[str, Any]],
) -> List[Tuple[str, str, List[Dict[str, Any]]]]:
    """
    Groups variant spellings within one region into candidate duplicate clusters.
    Returns list of (confidence, reason, member_entries) for clusters with >= 2 variants.
    Avoids transitive chaining through single-word first names (e.g. Edwin -> Edwin Chuka & Edwin Kerugoya).
    """
    n = len(region_entries)
    if n < 2:
        return []

    parent = list(range(n))

    def find(x: int) -> int:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def union(a: int, b: int) -> None:
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra

    pair_tier: Dict[Tuple[int, int], Tuple[str, str]] = {}

    def record_pair(i: int, j: int, tier: str, reason: str, do_union: bool) -> None:
        a, b = (i, j) if i < j else (j, i)
        if (a, b) not in pair_tier or (tier == "HIGH" and pair_tier[(a, b)][0] != "HIGH"):
            pair_tier[(a, b)] = (tier, reason)
        if do_union:
            union(a, b)

    pkeys = [punct_key(e["display_name"]) for e in region_entries]
    ctoks = [core_tokens(e["display_name"]) for e in region_entries]
    ckeys = [" ".join(t) for t in ctoks]

    # Pre-count how many multi-word names each single-token name prefixes (to prevent generic first-name bridges)
    single_prefix_targets: Dict[int, List[int]] = defaultdict(list)
    for i in range(n):
        if len(ctoks[i]) != 1 or len(ctoks[i][0]) < 4:
            continue
        tok = ctoks[i][0]
        for j in range(n):
            if i == j or len(ctoks[j]) < 2:
                continue
            if ctoks[j][0] == tok:
                # Only consider if they share a rep or territory (or both)
                if (region_entries[i]["reps"] & region_entries[j]["reps"]) or (
                    region_entries[i]["territories"] & region_entries[j]["territories"]
                ):
                    single_prefix_targets[i].append(j)

    for i in range(n):
        for j in range(i + 1, n):
            # 1. Exact punctuation/whitespace/case match -> HIGH
            if pkeys[i] == pkeys[j]:
                record_pair(i, j, "HIGH", "Identical after punctuation/spacing normalization", True)
                continue

            # 2. Identical after dropping generic suffix words (e.g. Acacia vs Acacia Wines) -> HIGH
            if ckeys[i] == ckeys[j] and len(ckeys[i]) >= 4:
                record_pair(i, j, "HIGH", "Matches after removing generic suffix (Wines/Distributors)", True)
                continue

            # 3. Single-token prefix match (e.g. Eutycus vs Eutycus-Maai Mahiu)
            if len(ctoks[i]) == 1 and j in single_prefix_targets.get(i, []):
                can_union = len(single_prefix_targets[i]) == 1
                record_pair(
                    i,
                    j,
                    "MEDIUM",
                    "Short name matches full name on shared rep/territory",
                    can_union,
                )
                continue
            if len(ctoks[j]) == 1 and i in single_prefix_targets.get(j, []):
                can_union = len(single_prefix_targets[j]) == 1
                record_pair(
                    i,
                    j,
                    "MEDIUM",
                    "Short name matches full name on shared rep/territory",
                    can_union,
                )
                continue

            # 4. Multi-word token subset (e.g. Golden Gate 2 vs Golden Gates 2 Chogoria)
            if len(ctoks[i]) >= 2 and len(ctoks[j]) >= 2:
                si, sj = set(ctoks[i]), set(ctoks[j])
                if si <= sj or sj <= si:
                    record_pair(i, j, "MEDIUM", "Multi-word token subset within same region", True)
                    continue

            # 5. High fuzzy similarity within same region (typo / minor spelling drift)
            ratio = SequenceMatcher(None, pkeys[i], pkeys[j]).ratio()
            core_ratio = SequenceMatcher(None, ckeys[i], ckeys[j]).ratio()
            if (ratio >= 0.87 or (core_ratio >= 0.88 and min(len(ckeys[i]), len(ckeys[j])) >= 7)) and ctoks[i][0][:3] == ctoks[j][0][:3]:
                record_pair(
                    i,
                    j,
                    "MEDIUM",
                    f"Similar spelling ({max(ratio, core_ratio):.0%})",
                    True,
                )

    groups: Dict[int, List[int]] = defaultdict(list)
    for idx in range(n):
        groups[find(idx)].append(idx)

    results: List[Tuple[str, str, List[Dict[str, Any]]]] = []
    seen_pairs: Set[Tuple[int, ...]] = set()

    for member_idxs in groups.values():
        if len(member_idxs) < 2:
            continue
        sig = tuple(sorted(member_idxs))
        seen_pairs.add(sig)
        tiers = []
        reasons = []
        for a_i in range(len(member_idxs)):
            for b_i in range(a_i + 1, len(member_idxs)):
                pair = tuple(sorted((member_idxs[a_i], member_idxs[b_i])))
                if pair in pair_tier:
                    tiers.append(pair_tier[pair][0])
                    reasons.append(pair_tier[pair][1])
        conf = "HIGH" if tiers and all(t == "HIGH" for t in tiers) else "MEDIUM"
        reason_str = "; ".join(sorted(set(reasons))) if reasons else "Variant match"
        results.append((conf, reason_str, [region_entries[k] for k in member_idxs]))

    # Emit non-unioned ambiguous single-word matches (e.g. "Edwin" matching 2+ "Edwin <Town>") as REVIEW groups
    for single_idx, targets in single_prefix_targets.items():
        if len(targets) <= 1:
            continue
        cand_idxs = sorted({single_idx, *targets})
        # Only emit if not already covered by a cluster
        if tuple(cand_idxs) in seen_pairs:
            continue
        results.append(
            (
                "REVIEW",
                "Short name matches multiple town-qualified names — verify manually before merging",
                [region_entries[k] for k in cand_idxs],
            )
        )

    return results


def choose_canonical_name(members: List[Dict[str, Any]], confidence: str) -> str:
    if confidence == "REVIEW":
        return ""
    # Prefer: appeared in Dealer_Data recently -> has both sheets -> highest Dealer_Data volume -> longest clean name
    ranked = sorted(
        members,
        key=lambda m: (
            1 if m["dealer_rows"] > 0 else 0,
            m["latest_dealer_ym"],
            round(m["total_cases"], 2),
            len(m["display_name"]),
        ),
        reverse=True,
    )
    return ranked[0]["display_name"]


def build_distributor_mapping_rows(
    variants: Dict[Tuple[str, str], Dict[str, Any]],
) -> List[Dict[str, Any]]:
    by_region: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for (_reg, _disp), entry in variants.items():
        by_region[entry["region"]].append(entry)

    rows: List[Dict[str, Any]] = []
    cluster_counter = 0

    tier_order = {"HIGH": 0, "MEDIUM": 1, "REVIEW": 2}
    for reg in sorted(by_region.keys()):
        clusters = cluster_region_distributors(by_region[reg])
        clusters.sort(key=lambda c: (tier_order.get(c[0], 9), c[2][0]["display_name"]))

        for conf, reason, members in clusters:
            cluster_counter += 1
            cid = f"{reg[:3].upper()}-{cluster_counter:03d}"
            suggested = choose_canonical_name(members, conf)
            auto_approve = "Y" if conf == "HIGH" else "REVIEW"

            members_sorted = sorted(
                members,
                key=lambda m: (-m["dealer_rows"], -m["total_cases"], m["display_name"]),
            )
            for m in members_sorted:
                _first, _latest, timeline = fmt_timeline(m["rep_months"])
                sheets_label = (
                    "Both"
                    if len(m["sheets"]) == 2
                    else next(iter(m["sheets"]))
                )
                canonical_val = suggested if suggested else m["display_name"]
                rows.append(
                    {
                        "Cluster_ID": cid,
                        "Region": reg,
                        "Confidence": conf,
                        "Current_Distributor_Name": m["display_name"],
                        "Raw_Spellings_In_File": " | ".join(sorted(m["raw_spellings"])),
                        "Sheets_Found": sheets_label,
                        "Territories_Used": ", ".join(sorted(m["territories"])),
                        "Reps_Timeline": timeline,
                        "Active_Months": len(m["active_months"]),
                        "Dealer_Cases": round(m["total_cases"], 2),
                        "Collections_KES": round(m["total_collections"], 2),
                        "Canonical_Distributor_Name": canonical_val,
                        "Approve (Y/N)": auto_approve,
                        "Match_Reason": reason,
                    }
                )
    return rows


def build_transferred_rows(
    variants: Dict[Tuple[str, str], Dict[str, Any]],
) -> List[Dict[str, Any]]:
    # Group by (Region, punct_key) so even spacing/hyphen variants across reps are visible
    grouped: Dict[Tuple[str, str], Dict[str, Any]] = {}
    for (_reg, _disp), entry in variants.items():
        key = (entry["region"], punct_key(entry["display_name"]))
        agg = grouped.setdefault(
            key,
            {
                "region": entry["region"],
                "names": set(),
                "territories": set(),
                "rep_months": defaultdict(set),
                "total_cases": 0.0,
                "total_collections": 0.0,
            },
        )
        agg["names"].add(entry["display_name"])
        agg["territories"].update(entry["territories"])
        for rep, ms in entry["rep_months"].items():
            agg["rep_months"][rep].update(ms)
        agg["total_cases"] += entry["total_cases"]
        agg["total_collections"] += entry["total_collections"]

    rows: List[Dict[str, Any]] = []
    for (reg, _pk), agg in sorted(grouped.items()):
        if len(agg["rep_months"]) < 2:
            continue
        first_rep, latest_rep, timeline = fmt_timeline(agg["rep_months"])
        rows.append(
            {
                "Region": reg,
                "Distributor_Name(s)": " | ".join(sorted(agg["names"])),
                "Rep_Count": len(agg["rep_months"]),
                "First_Rep": first_rep,
                "Latest_Rep": latest_rep,
                "Full_Rep_Timeline": timeline,
                "Territories": ", ".join(sorted(agg["territories"])),
                "Dealer_Data_Cases": round(agg["total_cases"], 2),
                "Collections_KES": round(agg["total_collections"], 2),
                "Integrity_Policy": "Preserve historical rows under prior rep(s); unify distributor name only",
            }
        )
    return rows


def generate_review_workbook(input_path: str, output_path: str) -> None:
    xl = pd.read_excel(input_path, sheet_name=None)
    territory_rows = build_territory_rows(xl)
    variants, overlap_rows = collect_distributor_stats(xl)
    dist_rows = build_distributor_mapping_rows(variants)
    transferred_rows = build_transferred_rows(variants)

    wb = openpyxl.Workbook()
    header_fill = PatternFill("solid", fgColor="1B365D")
    header_font = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
    high_fill = PatternFill("solid", fgColor="E8F5E9")
    med_fill = PatternFill("solid", fgColor="FFF8E1")
    rev_fill = PatternFill("solid", fgColor="FFEBEE")

    # Sheet 0: Instructions
    ws0 = wb.active
    ws0.title = "0_Instructions"
    instructions = [
        ("RV Brewing — Master Excel Territory & Distributor Cleanup Review", ""),
        ("Source Workbook", input_path),
        ("Generated At", datetime.now().strftime("%Y-%m-%d %H:%M:%S")),
        ("", ""),
        ("HOW TO REVIEW", ""),
        ("1. 1_Territory_Mapping", "Review territory spellings across all 5 sheets. Rows marked Approve = Y will standardize Territory names (e.g. Lower Muranga/Thika -> Muranga/Thika). Leave blank/N to keep unchanged."),
        ("2. 2_Distributor_Mapping", "Each Cluster_ID groups likely duplicate distributor spellings within the same Region (including accounts transferred between reps)."),
        ("   - HIGH (green, Approve = Y)", "Identical after punctuation/spacing or generic suffix cleanup (e.g. Lenash-Embu -> Lenash Embu)."),
        ("   - MEDIUM (amber, Approve = REVIEW)", "Likely variant (e.g. Eutycus <-> Eutycus-Maai Mahiu). Change Approve (Y/N) to Y to merge or N to keep separate, and edit Canonical_Distributor_Name if needed."),
        ("   - REVIEW (red, Approve = REVIEW)", "Ambiguous short name matching multiple accounts (e.g. Edwin -> Edwin Chuka vs Edwin Kerugoya). Do NOT approve unless confirmed."),
        ("3. 3_Transferred_Distributors", "Audit of distributors that moved across sales reps over time. Applying cleanup NEVER deletes or rewrites historical Rep assignments — only Territory/Distributor labels."),
        ("4. 4_Same_Month_Overlaps", "Audit of cases where two reps both have a row for the same distributor in the same month (for your visibility)."),
        ("", ""),
        ("SUMMARY COUNTS", ""),
        ("Unique (Region, Territory) combinations", len(territory_rows)),
        ("Distributor duplicate candidate rows", len(dist_rows)),
        ("Unique candidate clusters", len({r["Cluster_ID"] for r in dist_rows})),
        ("Transferred distributors (2+ reps)", len(transferred_rows)),
        ("Same-month multi-rep overlap rows", len(overlap_rows)),
    ]
    for row_vals in instructions:
        ws0.append(list(row_vals))
    ws0["A1"].font = Font(name="Calibri", size=14, bold=True, color="1B365D")
    ws0["A5"].font = Font(name="Calibri", size=11, bold=True, color="1B365D")
    ws0["A14"].font = Font(name="Calibri", size=11, bold=True, color="1B365D")
    ws0.column_dimensions["A"].width = 38
    ws0.column_dimensions["B"].width = 110

    def write_table_sheet(
        title: str,
        rows: List[Dict[str, Any]],
        empty_headers: List[str],
        highlight_col: Optional[str] = None,
    ) -> None:
        ws = wb.create_sheet(title)
        headers = list(rows[0].keys()) if rows else empty_headers
        ws.append(headers)
        for r_idx, row in enumerate(rows, start=2):
            ws.append([row[h] for h in headers])
            if highlight_col:
                val = str(row.get(highlight_col, "")).upper()
                fill = (
                    high_fill
                    if val in ("HIGH", "Y")
                    else med_fill
                    if val in ("MEDIUM", "REVIEW")
                    else None
                )
                if val == "REVIEW" and highlight_col == "Confidence":
                    fill = rev_fill
                if fill:
                    for c_idx in range(1, len(headers) + 1):
                        ws.cell(row=r_idx, column=c_idx).fill = fill
        style_sheet(ws, header_fill, header_font)

    write_table_sheet(
        "1_Territory_Mapping",
        territory_rows,
        [
            "Region",
            "Normalized_Territory",
            "Raw_Spellings",
            "Sheets",
            "Date_Range",
            "Reps",
            "Row_Count",
            "Canonical_Territory",
            "Approve (Y/N)",
            "Notes",
        ],
        highlight_col="Approve (Y/N)",
    )
    write_table_sheet(
        "2_Distributor_Mapping",
        dist_rows,
        [
            "Cluster_ID",
            "Region",
            "Confidence",
            "Current_Distributor_Name",
            "Raw_Spellings_In_File",
            "Sheets_Found",
            "Territories_Used",
            "Reps_Timeline",
            "Active_Months",
            "Dealer_Cases",
            "Collections_KES",
            "Canonical_Distributor_Name",
            "Approve (Y/N)",
            "Match_Reason",
        ],
        highlight_col="Confidence",
    )
    write_table_sheet(
        "3_Transferred_Distributors",
        transferred_rows,
        [
            "Region",
            "Distributor_Name(s)",
            "Rep_Count",
            "First_Rep",
            "Latest_Rep",
            "Full_Rep_Timeline",
            "Territories",
            "Dealer_Data_Cases",
            "Collections_KES",
            "Integrity_Policy",
        ],
    )
    write_table_sheet(
        "4_Same_Month_Overlaps",
        overlap_rows,
        [
            "Region",
            "Sheet",
            "Year",
            "Month",
            "Distributor_Variant",
            "Territory",
            "Rep",
            "Target_or_Billed",
            "Actual_or_Collected",
        ],
    )

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    wb.save(output_path)
    print(f"Review workbook created: {output_path}")
    print(f"  Territories listed: {len(territory_rows)}")
    print(
        f"  Distributor variant rows: {len(dist_rows)} "
        f"across {len({r['Cluster_ID'] for r in dist_rows})} clusters"
    )
    print(f"  Transferred distributors (2+ reps): {len(transferred_rows)}")
    print(f"  Same-month overlap rows: {len(overlap_rows)}")


def load_approved_mappings(
    review_path: str,
) -> Tuple[Dict[Tuple[str, str], str], Dict[Tuple[str, str], str]]:
    """Loads approved (Y) territory and distributor mappings from the review workbook."""
    terr_df = pd.read_excel(review_path, sheet_name="1_Territory_Mapping")
    dist_df = pd.read_excel(review_path, sheet_name="2_Distributor_Mapping")

    terr_map: Dict[Tuple[str, str], str] = {}
    for _, row in terr_df.iterrows():
        approve = str(row.get("Approve (Y/N)", "")).strip().upper()
        if approve != "Y":
            continue
        reg = normalize_region(row.get("Region"))
        canonical = normalize_territory(row.get("Canonical_Territory"))
        if not canonical:
            continue
        norm_src = normalize_territory(row.get("Normalized_Territory"))
        if norm_src:
            terr_map[(reg, norm_src.lower())] = canonical
        for raw_part in str(row.get("Raw_Spellings", "")).split("|"):
            cleaned = clean_display_name(raw_part).lower()
            if cleaned:
                terr_map[(reg, cleaned)] = canonical

    dist_map: Dict[Tuple[str, str], str] = {}
    for _, row in dist_df.iterrows():
        approve = str(row.get("Approve (Y/N)", "")).strip().upper()
        if approve != "Y":
            continue
        reg = normalize_region(row.get("Region"))
        canonical = clean_display_name(row.get("Canonical_Distributor_Name"))
        if not canonical:
            continue
        curr = clean_display_name(row.get("Current_Distributor_Name")).lower()
        if curr:
            dist_map[(reg, curr)] = canonical
        for raw_part in str(row.get("Raw_Spellings_In_File", "")).split("|"):
            cleaned = clean_display_name(raw_part).lower()
            if cleaned:
                dist_map[(reg, cleaned)] = canonical

    return terr_map, dist_map


def apply_review_mappings(input_path: str, review_path: str, dry_run: bool) -> None:
    terr_map, dist_map = load_approved_mappings(review_path)
    if not terr_map and not dist_map:
        print("No rows marked Approve (Y/N) = Y in review workbook. Nothing to apply.")
        return

    wb = openpyxl.load_workbook(input_path)
    terr_updates: Dict[str, int] = defaultdict(int)
    dist_updates: Dict[str, int] = defaultdict(int)

    for sheet_name in wb.sheetnames:
        ws = wb[sheet_name]
        headers = {
            str(ws.cell(row=1, column=c).value).strip(): c
            for c in range(1, ws.max_column + 1)
            if ws.cell(row=1, column=c).value is not None
        }
        reg_col = headers.get("Region")
        terr_col = headers.get("Territory")
        dist_col = headers.get("Distributor")
        if not reg_col:
            continue

        for r_idx in range(2, ws.max_row + 1):
            reg = normalize_region(ws.cell(row=r_idx, column=reg_col).value)

            if terr_col and terr_map:
                raw_t = clean_display_name(ws.cell(row=r_idx, column=terr_col).value)
                norm_t = normalize_territory(raw_t)
                new_t = terr_map.get((reg, raw_t.lower())) or terr_map.get((reg, norm_t.lower()))
                if new_t and new_t != raw_t:
                    if not dry_run:
                        ws.cell(row=r_idx, column=terr_col).value = new_t
                    terr_updates[sheet_name] += 1

            if dist_col and dist_map and sheet_name in ("Dealer_Data", "Distributor_Collections"):
                raw_d = clean_display_name(ws.cell(row=r_idx, column=dist_col).value)
                new_d = dist_map.get((reg, raw_d.lower()))
                if new_d and new_d.lower() != raw_d.lower() or (new_d and new_d != raw_d):
                    target_val = new_d.upper() if raw_d.isupper() else new_d
                    if target_val != raw_d:
                        if not dry_run:
                            ws.cell(row=r_idx, column=dist_col).value = target_val
                        dist_updates[sheet_name] += 1

    mode = "DRY RUN" if dry_run else "APPLIED"
    print(f"=== {mode} CLEANUP SUMMARY ===")
    print("Territory updates by sheet:", dict(terr_updates))
    print("Distributor updates by sheet:", dict(dist_updates))

    if not dry_run:
        ts = datetime.now().strftime("%Y%m%d_%H%M%S")
        base, ext = os.path.splitext(input_path)
        backup_path = f"{base}.backup_{ts}{ext}"
        shutil.copy2(input_path, backup_path)
        wb.save(input_path)
        print(f"Backup saved: {backup_path}")
        print(f"Updated workbook saved: {input_path}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument(
        "--generate-review",
        action="store_true",
        help="Generate distributor_cleanup_review.xlsx without modifying the source workbook",
    )
    mode.add_argument(
        "--apply-review",
        action="store_true",
        help="Apply approved (Y) mappings from the review workbook to master_sales_data.xlsx",
    )
    parser.add_argument("--input", required=True, help="Path to master_sales_data.xlsx")
    parser.add_argument("--output", help="Output path for --generate-review")
    parser.add_argument("--review", help="Reviewed workbook path for --apply-review")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Preview changes without modifying master_sales_data.xlsx",
    )
    args = parser.parse_args()

    if args.generate_review:
        if not args.output:
            parser.error("--output is required with --generate-review")
        generate_review_workbook(args.input, args.output)
    elif args.apply_review:
        if not args.review:
            parser.error("--review is required with --apply-review")
        apply_review_mappings(args.input, args.review, dry_run=args.dry_run)


if __name__ == "__main__":
    main()
