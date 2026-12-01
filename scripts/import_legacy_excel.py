"""
Import historical data from the legacy master_sales_data.xlsx (the file consumed by
monthly_report_proper.py) into the new PostgreSQL database, via the backend API.

This lets the new dashboards show trend history from day one instead of starting
blank. Run once per historical file, or re-run safely — records are upserted by
natural key (rep + year + month for targets; SKU name for SKUs).

Usage:
    python3 import_legacy_excel.py --file /path/to/master_sales_data.xlsx --api http://localhost:4000 --token <admin_jwt>

Requires an admin JWT (login via POST /auth/login first, or use the seeded dev admin).
"""

import argparse
import sys

import pandas as pd
import requests


def load_sheet(path: str, sheet_name: str) -> pd.DataFrame:
    try:
        return pd.read_excel(path, sheet_name=sheet_name)
    except ValueError:
        print(f"  (sheet '{sheet_name}' not found — skipping)")
        return pd.DataFrame()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--file", required=True, help="Path to master_sales_data.xlsx")
    parser.add_argument("--api", default="http://localhost:4000", help="Backend API base URL")
    parser.add_argument("--token", required=True, help="Admin JWT (from POST /auth/login)")
    args = parser.parse_args()

    headers = {"Authorization": f"Bearer {args.token}", "Content-Type": "application/json"}

    print(f"Reading {args.file} ...")
    rep_data = load_sheet(args.file, "Rep_Data")
    sku_data = load_sheet(args.file, "SKU_Data")
    dealer_data = load_sheet(args.file, "Dealer_Data")
    collections_data = load_sheet(args.file, "Distributor_Collections")

    if rep_data.empty:
        print("No Rep_Data found — nothing to import. Check the file and sheet names.")
        sys.exit(1)

    print(f"Found {len(rep_data)} Rep_Data rows, {len(sku_data)} SKU_Data rows, "
          f"{len(dealer_data)} Dealer_Data rows, {len(collections_data)} Collections rows.")

    # NOTE: this script assumes /import/legacy-targets and /import/legacy-skus
    # endpoints exist on the backend (Phase 1 item 5). They are intentionally not
    # scaffolded in the initial backend routes yet — build them to accept a batch of
    # rows and upsert Region/Territory/User/Target records by name, creating any
    # missing Region/Territory/rep-User records as placeholders (role="rep",
    # inactive, phone unset) that an admin can later fill in with real contact
    # details via the web dashboard.

    payload = {
        "repData": rep_data.to_dict(orient="records"),
        "skuData": sku_data.to_dict(orient="records"),
        "dealerData": dealer_data.to_dict(orient="records"),
        "collectionsData": collections_data.to_dict(orient="records"),
    }

    print("Posting to /import/legacy-data ...")
    resp = requests.post(f"{args.api}/import/legacy-data", json=payload, headers=headers)
    if resp.status_code >= 400:
        print(f"Import failed: {resp.status_code} {resp.text}")
        sys.exit(1)

    result = resp.json()
    print("Import complete:")
    print(f"  Regions created:     {result.get('regionsCreated', '?')}")
    print(f"  Territories created: {result.get('territoriesCreated', '?')}")
    print(f"  Reps created:        {result.get('repsCreated', '?')}")
    print(f"  Targets imported:    {result.get('targetsImported', '?')}")
    print(f"  SKU volumes imported:{result.get('skuVolumesImported', '?')}")
    print(f"  Collections imported:{result.get('collectionsImported', '?')}")


if __name__ == "__main__":
    main()
