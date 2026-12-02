"""
Wrapper to run RV Brewing's external monthly report script for a requested
(year, month) without modifying the external script on disk.

Prints a final marker line `REPORT_RESULT_JSON:{"xlsx": "...", "pptx": "..."}`.
"""

import argparse
import json
import os
import re
import sys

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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--script", required=True, help="Path to monthly report Python script")
    parser.add_argument("--data", required=True, help="Path to master_sales_data.xlsx")
    parser.add_argument("--output-dir", required=True, help="Directory for output XLSX/PPTX files")
    parser.add_argument("--year", required=True, type=int)
    parser.add_argument("--month", required=True, type=int)
    args = parser.parse_args()

    if args.month < 1 or args.month > 12:
        print(f"Invalid month: {args.month}", file=sys.stderr)
        sys.exit(1)

    if not os.path.exists(args.script):
        print(f"Report script not found: {args.script}", file=sys.stderr)
        sys.exit(1)

    if not os.path.exists(args.data):
        print(f"Master Excel file not found: {args.data}", file=sys.stderr)
        sys.exit(1)

    os.makedirs(args.output_dir, exist_ok=True)

    with open(args.script, "r", encoding="utf-8") as f:
        source = f.read()

    # Override CONFIG right after its block in the script without touching the source file.
    override_snippet = (
        f'\nCONFIG["report_month"] = {args.month}\n'
        f'CONFIG["report_year"] = {args.year}\n'
        f'CONFIG["data_file"] = {json.dumps(args.data)}\n'
        f'CONFIG["output_dir"] = {json.dumps(args.output_dir)}\n'
        f'CONFIG["dashboard_dir"] = {json.dumps(args.output_dir)}\n'
    )

    # Inject immediately before `# SECTION 2:` (or after `CONFIG = { ... }`).
    pattern = r"(CONFIG\s*=\s*\{.*?\n\})"
    patched, count = re.subn(pattern, r"\1" + override_snippet, source, count=1, flags=re.DOTALL)
    if count == 0:
        print("Could not locate CONFIG block in report script", file=sys.stderr)
        sys.exit(1)

    # Execute with clean sys.argv so `--create-template` is never triggered.
    sys.argv = [args.script]
    exec_globals = {"__name__": "__main__", "__file__": args.script}
    exec(compile(patched, args.script, "exec"), exec_globals)

    month_name = MONTH_NAMES[args.month]
    xlsx_path = os.path.join(args.output_dir, f"Sales_Report_{month_name}_{args.year}.xlsx")
    pptx_path = os.path.join(args.output_dir, f"Sales_Presentation_{month_name}_{args.year}.pptx")

    result = {
        "xlsx": xlsx_path if os.path.exists(xlsx_path) else None,
        "pptx": pptx_path if os.path.exists(pptx_path) else None,
    }
    print(f"REPORT_RESULT_JSON:{json.dumps(result)}")


if __name__ == "__main__":
    main()
