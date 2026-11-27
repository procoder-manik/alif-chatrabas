"""Golden test: load the Excel sample's inputs into Postgres, compare compute_period with Excel.

Setup (run in a scratch folder):
  1. copy excel/mess-monthly-hisab-sample.xlsx -> golden.xlsx, set সদস্য!E15 = "সক্রিয়"
  2. powershell dump_final.ps1 -Path golden.xlsx -Out golden.json   (needs Excel)
  3. local Postgres on port 55432, db "mess": load supabase_stub.sql then database/schema.sql
  4. python golden_test.py   -> "mismatches: 0"
"""
import json, subprocess, sys, uuid
import openpyxl

PSQL = r"C:\Users\acer\scoop\apps\postgresql\current\bin\psql.exe"
wbv = openpyxl.load_workbook("golden.xlsx", data_only=True)
M0, M1 = 8, 32

def q(v):
    return "null" if v is None else "'" + str(v).replace("'", "''") + "'"

sql = ["begin;",
       "delete from cleaning_duties; delete from billing_periods; delete from members;",
       "insert into billing_periods (id, year, month) values ('00000000-0000-0000-0000-0000000000a1', 2025, 10);"]
P = "'00000000-0000-0000-0000-0000000000a1'"
mem = wbv["সদস্য"]
ids = {}
for r in range(M0, M1 + 1):
    name = mem.cell(r, 2).value
    if not name:
        continue
    ids[name] = str(uuid.uuid4())
    sql.append(f"insert into members (id, full_name, joined_on) values ('{ids[name]}', {q(name)}, '2025-01-01');")
    sql.append(f"insert into opening_balances values ({P}, '{ids[name]}', {mem.cell(r, 6).value or 0}, {mem.cell(r, 7).value or 0});")

def grid(sheet, table):
    ws = wbv[sheet]
    for r in range(M0, M1 + 1):
        name = mem.cell(r, 2).value          # grid name column is a formula
        if not name:
            continue
        for d in range(1, 32):
            v = ws.cell(r, 2 + d).value
            if not v:
                continue
            if table == "meal_entries":
                lunch = min(1, v); night = v - lunch
                sql.append(f"insert into meal_entries (member_id, meal_date, period_id, lunch, night) "
                           f"values ('{ids[name]}', '2025-10-{d:02d}', {P}, {lunch}, {night});")
            else:
                sql.append(f"insert into rice_entries (member_id, entry_date, period_id, count) "
                           f"values ('{ids[name]}', '2025-10-{d:02d}', {P}, {v});")
grid("মিল", "meal_entries")
grid("চাল", "rice_entries")

def rows(sheet, first, last, need_col):
    ws = wbv[sheet]
    for r in range(first, last + 1):
        if ws.cell(r, need_col).value not in (None, ""):
            yield [ws.cell(r, c).value for c in range(1, 10)]

for v in rows("জমা", 8, 207, 3):
    sql.append(f"insert into deposits (period_id, member_id, deposited_on, amount, rice_pots) values "
               f"({P}, '{ids[v[2]]}', '{v[1]:%Y-%m-%d}', {v[3] or 0}, {v[4] or 0});")
for v in rows("গেস্ট মিল", 8, 67, 3):
    sql.append(f"insert into guest_meals (period_id, host_member_id, meal_date, slot, count) values "
               f"({P}, '{ids[v[2]]}', '{v[1]:%Y-%m-%d}', 'lunch', {v[3]});")
for v in rows("বাজার", 8, 47, 7):
    sql.append(f"insert into market_days (period_id, market_date, status, advance_amount, actual_amount) values "
               f"({P}, '{v[1]:%Y-%m-%d}', 'done', {v[5]}, {v[6]});")
for v in rows("অতিরিক্ত", 8, 47, 5):
    st = "paid" if v[5] == "পরিশোধিত" else "unpaid"
    sql.append(f"insert into shared_expenses (period_id, category_id, expense_date, amount, status, paid_on) values "
               f"({P}, 1, '{v[3]:%Y-%m-%d}', {v[4]}, '{st}', {q(v[3].strftime('%Y-%m-%d')) if st=='paid' else 'null'});")
for v in rows("জরিমানা", 8, 37, 5):
    sql.append(f"insert into fines (period_id, member_id, fine_date, reason, amount) values "
               f"({P}, '{ids[v[2]]}', '{v[1]:%Y-%m-%d}', {q(v[3])}, {v[4]});")
sql.append(f"select jsonb_agg(to_jsonb(c)) from compute_period({P}) c;")
sql.append("rollback;")

out = subprocess.run([PSQL, "-p", "55432", "-U", "postgres", "-d", "mess", "-tA", "-v", "ON_ERROR_STOP=1"],
                     input="\n".join(sql), capture_output=True, text=True, encoding="utf-8")
if out.returncode:
    print(out.stderr); sys.exit(1)
line = [l for l in out.stdout.splitlines() if l.startswith("[")][0]
db = {r["full_name"]: r for r in json.loads(line)}

G = json.load(open("golden.json", encoding="utf-8-sig"))
class _Cell:
    def __init__(self, v): self.value = v
class _Sheet:
    def __getitem__(self, ref):
        col = ord(ref[0]) - 64; row = int(ref[1:]); return _Cell(G[row - 1][col - 1])
    def cell(self, r, c): return _Cell(G[r - 1][c - 1])
fin = _Sheet()
cols = {"opening_balance": 3, "deposits": 4, "own_meals": 6, "billable_meals": 7, "guest_meals": 8,
        "meal_cost": 9, "guest_cost": 10, "extra_share": 11, "fines": 12, "total_cost": 13,
        "closing_balance": 14, "rice_opening": 16, "rice_deposit": 17, "rice_used": 18, "rice_closing": 19}
bad = 0
first = next(iter(db.values()))
for key, cell in (("meal_rate", "D8"), ("total_market", "D6"), ("total_meals", "D7"),
                  ("extra_per_member", "D11"), ("member_count", "D10")):
    ok = abs(float(first[key]) - float(fin[cell].value)) < 0.005
    bad += not ok
    print(f"{'OK ' if ok else 'BAD'} {key:18} db={first[key]}  excel={fin[cell].value}")
for r in range(18, 43):
    name = fin.cell(r, 2).value
    if not name:
        continue
    for k, c in cols.items():
        e, g = float(fin.cell(r, c).value or 0), float(db[name][k])
        if abs(e - g) > 0.005:
            bad += 1
            print(f"BAD {name} {k}: db={g} excel={e}")
print(f"members compared: {len(db)}, mismatches: {bad}")
