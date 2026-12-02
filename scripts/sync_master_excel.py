"""
Clean and parse RV Brewing's master_sales_data.xlsx using the exact normalization
rules from monthly_report_proper_dashboard rolling improvements.py.

Can either emit normalized JSON to stdout (--json-stdout) for backend ingestion,
or POST directly to the backend /import/legacy-data endpoint (--api + --token).
"""

import argparse
import json
import re
import sys
from typing import Any, Dict, List

import pandas as pd
import requests

REGION_MAP = {
    "WESTERN": "Western Kenya",
    "EASTERN": "Eastern Kenya",
    "CENTRAL": "Central",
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


def normalize_name(value: Any) -> str:
    if value is None or (isinstance(value, float) and pd.isna(value)):
        return ""
    s = re.sub(r"\s+", " ", str(value).strip())
    if s.lower() in ("", "nan", "none"):
        return ""
    s = re.sub(r"\s*/\s*", "/", s)
    return s.title()


def normalize_sku(value: Any) -> str:
    if value is None or (isinstance(value, float) and pd.isna(value)):
        return ""
    s = re.sub(r"\s+", " ", str(value).strip())
    if s.lower() in ("", "nan", "none"):
        return ""
    return s.upper()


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


def load_clean_workbook(path: str) -> Dict[str, List[Dict[str, Any]]]:
    xl = pd.read_excel(path, sheet_name=None)

    rep_rows: List[Dict[str, Any]] = []
    if "Rep_Data" in xl:
        df = xl["Rep_Data"].copy()
        df.columns = [str(c).strip() for c in df.columns]
        for _, r in df.iterrows():
            rep = normalize_name(r.get("Rep"))
            year = safe_int(r.get("Year"))
            month = safe_int(r.get("Month"))
            if not rep or year <= 0 or month < 1 or month > 12:
                continue
            rep_rows.append(
                {
                    "region": normalize_region(r.get("Region")),
                    "territory": normalize_name(r.get("Territory")) or "Unassigned",
                    "repName": rep,
                    "year": year,
                    "month": month,
                    "salesTarget": safe_float(r.get("Target")),
                    "salesActual": safe_float(r.get("Actual")),
                }
            )

    sku_rows: List[Dict[str, Any]] = []
    if "SKU_Data" in xl:
        df = xl["SKU_Data"].copy()
        df.columns = [str(c).strip() for c in df.columns]
        for _, r in df.iterrows():
            rep = normalize_name(r.get("Rep"))
            sku = normalize_sku(r.get("SKU"))
            year = safe_int(r.get("Year"))
            month = safe_int(r.get("Month"))
            if not rep or not sku or year <= 0 or month < 1 or month > 12:
                continue
            sku_rows.append(
                {
                    "region": normalize_region(r.get("Region")),
                    "territory": normalize_name(r.get("Territory")) or "Unassigned",
                    "repName": rep,
                    "skuName": sku,
                    "year": year,
                    "month": month,
                    "volume": safe_float(r.get("Volume")),
                }
            )

    dealer_rows: List[Dict[str, Any]] = []
    if "Dealer_Data" in xl:
        df = xl["Dealer_Data"].copy()
        df.columns = [str(c).strip() for c in df.columns]
        for _, r in df.iterrows():
            dist = normalize_name(r.get("Distributor"))
            year = safe_int(r.get("Year"))
            month = safe_int(r.get("Month"))
            if not dist or year <= 0 or month < 1 or month > 12:
                continue
            dealer_rows.append(
                {
                    "region": normalize_region(r.get("Region")),
                    "territory": normalize_name(r.get("Territory")) or "Unassigned",
                    "repName": normalize_name(r.get("Rep")),
                    "distributorName": dist,
                    "year": year,
                    "month": month,
                    "target": safe_float(r.get("Target")),
                    "actual": safe_float(r.get("Actual")),
                }
            )

    collections_rows: List[Dict[str, Any]] = []
    if "Distributor_Collections" in xl:
        df = xl["Distributor_Collections"].copy()
        df.columns = [str(c).strip() for c in df.columns]
        for _, r in df.iterrows():
            dist = normalize_name(r.get("Distributor"))
            year = safe_int(r.get("Year"))
            month = safe_int(r.get("Month"))
            if not dist or year <= 0 or month < 1 or month > 12:
                continue
            collections_rows.append(
                {
                    "region": normalize_region(r.get("Region")),
                    "territory": normalize_name(r.get("Territory")) or "Unassigned",
                    "repName": normalize_name(r.get("Rep")),
                    "distributorName": dist,
                    "year": year,
                    "month": month,
                    "salesBilled": safe_float(r.get("Sales")),
                    "collectionsReceived": safe_float(r.get("Collections")),
                }
            )

    weekly_rows: List[Dict[str, Any]] = []
    if "Weekly_Sales" in xl:
        df = xl["Weekly_Sales"].copy()
        df.columns = [str(c).strip() for c in df.columns]
        for _, r in df.iterrows():
            rep = normalize_name(r.get("Rep"))
            year = safe_int(r.get("Year"))
            month = safe_int(r.get("Month"))
            week = safe_int(r.get("Week"))
            if not rep or year <= 0 or month < 1 or month > 12 or week < 1:
                continue
            weekly_rows.append(
                {
                    "region": normalize_region(r.get("Region")),
                    "territory": normalize_name(r.get("Territory")) or "Unassigned",
                    "repName": rep,
                    "year": year,
                    "month": month,
                    "week": week,
                    "sales": safe_float(r.get("Sales")),
                }
            )

    return {
        "repData": rep_rows,
        "skuData": sku_rows,
        "dealerData": dealer_rows,
        "collectionsData": collections_rows,
        "weeklySalesData": weekly_rows,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--file", required=True, help="Path to master_sales_data.xlsx")
    parser.add_argument(
        "--json-stdout",
        action="store_true",
        help="Emit cleaned JSON payload to stdout instead of posting over HTTP",
    )
    parser.add_argument("--api", default="http://localhost:4001", help="Backend API base URL")
    parser.add_argument("--token", help="Admin or National Manager JWT")
    args = parser.parse_args()

    payload = load_clean_workbook(args.file)

    if args.json_stdout:
        print(json.dumps(payload, ensure_ascii=False))
        return

    if not args.token:
        print("Error: --token is required unless --json-stdout is set", file=sys.stderr)
        sys.exit(1)

    headers = {"Authorization": f"Bearer {args.token}", "Content-Type": "application/json"}
    resp = requests.post(
        f"{args.api.rstrip('/')}/import/legacy-data",
        json={**payload, "reconcile": True},
        headers=headers,
        timeout=120,
    )
    if resp.status_code >= 400:
        print(f"Import failed: {resp.status_code} {resp.text}", file=sys.stderr)
        sys.exit(1)

    print(json.dumps(resp.json(), indent=2))


if __name__ == "__main__":
    main()
