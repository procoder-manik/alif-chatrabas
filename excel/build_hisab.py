"""Builds the monthly mess accounts workbook (মাসিক হিসাব) for আলিফ ছাত্রাবাস.

Run:  python build_hisab.py            -> blank template + sample workbook
"""
import random
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.formatting.rule import FormulaRule, CellIsRule
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter as L

FONT = "Nirmala UI"  # renders both Bangla and English on Windows
N = 25               # member capacity
M0 = 8               # first data row on member-based sheets
M1 = M0 + N - 1      # last member row (32)

NAVY = "1F3864"
F_TITLE = Font(name=FONT, size=16, bold=True, color=NAVY)
F_SUB = Font(name=FONT, size=10, color="404040")
F_HEAD = Font(name=FONT, size=10, bold=True, color="FFFFFF")
F_HEAD_EN = Font(name=FONT, size=8, italic=True, color="DDE4F0")
F_BODY = Font(name=FONT, size=10)
F_BOLD = Font(name=FONT, size=10, bold=True)
F_EN = Font(name=FONT, size=8, italic=True, color="7F7F7F")
F_INPUT = Font(name=FONT, size=10, color="0000FF")

FILL_HEAD = PatternFill("solid", fgColor=NAVY)
FILL_HEAD2 = PatternFill("solid", fgColor="2F5597")
FILL_INPUT = PatternFill("solid", fgColor="FFF2CC")
FILL_CALC = PatternFill("solid", fgColor="F2F2F2")
FILL_TOTAL = PatternFill("solid", fgColor="D9E1F2")
FILL_OFF = PatternFill("solid", fgColor="BFBFBF")

THIN = Side(style="thin", color="A6A6A6")
BOX = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
CENTER = Alignment(horizontal="center", vertical="center", wrap_text=True)
LEFT = Alignment(horizontal="left", vertical="center", wrap_text=True)
NOWRAP = Alignment(horizontal="left", vertical="center", wrap_text=False)

MONEY = '#,##0;[Red]-#,##0;"-"'
MONEY2 = '#,##0.00;[Red]-#,##0.00;"-"'
QTY = '0.0#;[Red]-0.0#;"-"'
DATE = "dd/mm/yyyy"

S = {  # sheet names
    "set": "সেটিংস",
    "mem": "সদস্য",
    "dep": "জমা",
    "meal": "মিল",
    "guest": "গেস্ট মিল",
    "rice": "চাল",
    "bazar": "বাজার",
    "extra": "অতিরিক্ত",
    "fine": "জরিমানা",
    "toilet": "টয়লেট পরিষ্কার",
    "final": "চূড়ান্ত হিসাব",
}


def ref(sheet, cell):
    return f"'{S[sheet]}'!{cell}"


# Settings cells
MESS, ADDR, MON, YEAR, MONNAME, MGR, PREP, MINMEAL, GUESTX, DAYS, RICEUSED = (
    ref("set", f"$C${r}") for r in (5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15)
)
CAT_RANGE = ref("set", "$F$5:$F$16")
PAY_RANGE = ref("set", "$H$5:$H$10")
STATUS_RANGE = ref("set", "$J$5:$J$6")
PAIDST_RANGE = ref("set", "$L$5:$L$6")
NAMES = ref("mem", f"$B${M0}:$B${M1}")
ACTIVE = "সক্রিয়"
TOILET_ST_RANGE = ref("set", "$N$5:$N$8")

# Current members (from the user's toilet schedule, 2026-11-27). Update in the সদস্য sheet.
REAL_MEMBERS = ["Fahim", "Ariful", "Younus", "Sagor", "Nisan", "Nurujjaman", "Hasinur",
                "Tonmoy", "Sourov", "Sabbir", "Jahid", "Safi", "Manik", "Mahir", "Mujahid",
                "Jomir", "Adil", "Sohag"]
TOILET_SCHEDULE = [((2026, 11, 5), "Fahim", "Ariful", "Younus"),
                   ((2026, 11, 12), "Sagor", "Nisan", "Nurujjaman"),
                   ((2026, 11, 19), "Hasinur", "Tonmoy", "Sourov"),
                   ((2026, 11, 26), "Sabbir", "Jahid", "Safi"),
                   ((2026, 12, 3), "Manik", "Mahir", "Mujahid"),
                   ((2026, 12, 10), "Jomir", "Adil", "Sohag")]


def cell(ws, r, c, v=None, font=F_BODY, fill=None, fmt=None, align=CENTER, border=True):
    x = ws.cell(row=r, column=c, value=v)
    x.font = font
    if fill:
        x.fill = fill
    if fmt:
        x.number_format = fmt
    x.alignment = align
    if border:
        x.border = BOX
    return x


def header_block(ws, title_bn, title_en, last_col):
    """Rows 1-4: mess name, address, sheet title with month + manager."""
    for r in range(1, 5):
        ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=last_col)
    cell(ws, 1, 1, f"={MESS}", F_TITLE, border=False)
    cell(ws, 2, 1, f"={ADDR}", F_SUB, border=False)
    cell(ws, 3, 1,
         f'="{title_bn}  |  মাস: "&{MONNAME}&"  |  মিল ম্যানেজার: "&{MGR}',
         Font(name=FONT, size=12, bold=True), border=False)
    cell(ws, 4, 1, f'="{title_en}  ·  "&TEXT(DATE({YEAR},{MON},1),"mmmm yyyy")',
         F_EN, border=False)
    ws.row_dimensions[1].height = 26


def table_head(ws, row, cols, start_col=1):
    """cols: list of (bangla, english, width)."""
    for i, (bn, en, w) in enumerate(cols):
        c = start_col + i
        cell(ws, row, c, bn, F_HEAD, FILL_HEAD)
        cell(ws, row + 1, c, en, F_HEAD_EN, FILL_HEAD2)
        if w:
            ws.column_dimensions[L(c)].width = w
    ws.row_dimensions[row].height = 30


def page_setup(ws, title_rows="6:7", landscape=True):
    ws.page_setup.orientation = "landscape" if landscape else "portrait"
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.print_title_rows = title_rows
    ws.page_margins.left = ws.page_margins.right = 0.3
    ws.page_margins.top = ws.page_margins.bottom = 0.5
    ws.oddFooter.center.text = "&P / &N"
    ws.oddFooter.center.font = FONT


def list_dv(ws, formula, rng, prompt=None):
    dv = DataValidation(type="list", formula1=formula, allow_blank=True)
    if prompt:
        dv.promptTitle, dv.prompt = "নির্বাচন করুন", prompt
    ws.add_data_validation(dv)
    dv.add(rng)


def member_name(r):
    m = ref("mem", f"$B${r}")
    return f'=IF({m}="","",{m})'


# ---------------------------------------------------------------- sheets
def build_settings(wb):
    ws = wb.active
    ws.title = S["set"]
    ws.merge_cells("A1:D1")
    cell(ws, 1, 1, "সেটিংস ও নিয়ম", F_TITLE, border=False, align=LEFT)
    cell(ws, 2, 1, "Settings & Rules — হলুদ ঘরগুলো পূরণ করুন (fill the yellow cells)",
         F_EN, border=False, align=LEFT)
    table_head(ws, 3, [("বিষয়", "Item", 34), ("English", "", 26),
                       ("মান", "Value", 26), ("নোট", "Note", 46)])
    rows = [
        ("মেসের নাম", "Mess name", "আলিফ ছাত্রাবাস", "", True, None),
        ("ঠিকানা", "Address", "মির্জাপুর, দিনাজপুর", "", True, None),
        ("মাস (১–১২)", "Month number", 10, "যেমন অক্টোবর = 10", True, "0"),
        ("বছর", "Year", 2025, "", True, "0"),
        ("মাসের নাম", "Month name (auto)",
         f'=CHOOSE(C7,"জানুয়ারি","ফেব্রুয়ারি","মার্চ","এপ্রিল","মে","জুন","জুলাই",'
         f'"আগস্ট","সেপ্টেম্বর","অক্টোবর","নভেম্বর","ডিসেম্বর")&" "&C8',
         "স্বয়ংক্রিয়", False, None),
        ("মিল ম্যানেজার", "Meal manager", "", "এই মাসের দায়িত্বপ্রাপ্ত", True, None),
        ("হিসাব প্রস্তুতের তারিখ", "Statement date", None, "", True, DATE),
        ("ন্যূনতম মিল (Fixed Meal)", "Minimum billable meals", 14,
         "এর কম খেলেও এত মিলের বিল হবে (IDEA.md §13.4)। নিয়ম বন্ধ রাখতে 0 লিখুন", True, "0"),
        ("গেস্ট মিলে অতিরিক্ত চার্জ (৳/মিল)", "Guest meal surcharge", 5,
         "গেস্ট মিল = মিল রেট + এই টাকা", True, MONEY),
        ("মাসের দিন সংখ্যা", "Days in month (auto)", "=DAY(DATE(C8,C7+1,0))",
         "স্বয়ংক্রিয়", False, "0"),
        ("মাসে মোট চাল খরচ (পট) — ঐচ্ছিক", "Total rice cooked (pot) — optional", None,
         "ফাঁকা রাখলে: চাল শিটের সংখ্যাই পট হিসেবে ধরা হবে", True, QTY),
    ]
    for i, (bn, en, val, note, is_input, fmt) in enumerate(rows):
        r = 5 + i
        cell(ws, r, 1, bn, F_BODY, align=LEFT)
        cell(ws, r, 2, en, F_EN, align=LEFT)
        cell(ws, r, 3, val, F_INPUT if is_input else F_BOLD,
             FILL_INPUT if is_input else FILL_CALC, fmt)
        cell(ws, r, 4, note, F_EN, align=LEFT)

    lists = {
        6: ("খরচের খাত", "Categories",
            ["খালা বিল (রাঁধুনি)", "ওয়াইফাই বিল", "বিদ্যুৎ বিল", "গ্যাস বিল", "খড়ি বিল",
             "সাবান/পরিষ্কার সামগ্রী", "পানি বিল", "মেরামত", "পরিবহন/রিক্সা", "চাল ক্রয়",
             "বিবিধ", "অন্যান্য"]),
        8: ("জমার মাধ্যম", "Payment method", ["ক্যাশ", "বিকাশ", "নগদ", "রকেট", "ব্যাংক", "অন্যান্য"]),
        10: ("সদস্য অবস্থা", "Member status", [ACTIVE, "প্রাক্তন"]),
        12: ("পরিশোধ অবস্থা", "Paid status", ["পরিশোধিত", "অপরিশোধিত"]),
        14: ("টয়লেট অবস্থা", "Cleaning status", ["সম্পন্ন", "বাকি", "মিস", "বদলি"]),
    }
    for col, (bn, en, items) in lists.items():
        cell(ws, 3, col, bn, F_HEAD, FILL_HEAD)
        cell(ws, 4, col, en, F_HEAD_EN, FILL_HEAD2)
        ws.column_dimensions[L(col)].width = 24
        ws.column_dimensions[L(col - 1)].width = 2
        for i, it in enumerate(items):
            cell(ws, 5 + i, col, it, F_INPUT, FILL_INPUT, align=LEFT)

    r = 19
    cell(ws, r, 1, "কীভাবে ব্যবহার করবেন (How to use)", F_BOLD, border=False, align=LEFT)
    guide = [
        "১. হলুদ ঘর = আপনি লিখবেন (input)। ধূসর/সাদা ঘর = স্বয়ংক্রিয় সূত্র, এগুলো বদলাবেন না।",
        "২. ‘সদস্য’ শিটে নাম, অবস্থা ও আগের মাসের ব্যালেন্স লিখুন — বাকি সব শিটে নাম নিজে থেকেই আসবে।",
        "৩. ‘জমা’ শিটে প্রতিটি জমা আলাদা লাইনে লিখুন — একজন একাধিকবার টাকা/চাল জমা দিতে পারে।",
        "৪. ‘মিল’ শিটে প্রতিদিন: দুপুর = ১ মিল, রাত+সকাল = ১ মিল। দুইবেলা = ২, অর্ধেক = ০.৫।",
        "৫. ‘গেস্ট মিল’, ‘চাল’, ‘বাজার’, ‘অতিরিক্ত’, ‘জরিমানা’ শিট পূরণ করুন।",
        "৬. ‘চূড়ান্ত হিসাব’ শিট সব হিসাব নিজে থেকে করবে — প্রিন্ট বা PDF করে দিন।",
        "মিল রেট = মোট বাজার খরচ ÷ মোট মিল (বিলযোগ্য মিল + গেস্ট মিল)",
        "জনপ্রতি অতিরিক্ত = মোট অতিরিক্ত খরচ ÷ সক্রিয় সদস্য সংখ্যা",
        "মোট খরচ = মিল খরচ + গেস্ট মিল খরচ + অতিরিক্ত ভাগ + জরিমানা",
        "ব্যালেন্স = (আগের ব্যালেন্স + এই মাসের জমা) − মোট খরচ  →  ধনাত্মক = পাবে, ঋণাত্মক = দিবে",
    ]
    for i, g in enumerate(guide):
        ws.merge_cells(start_row=r + 1 + i, start_column=1, end_row=r + 1 + i, end_column=4)
        cell(ws, r + 1 + i, 1, g, F_BOLD if i >= 6 else F_BODY, border=False, align=LEFT)
    cell(ws, r + 12, 1, "নমুনা ঘর:", F_BODY, border=False, align=LEFT)
    cell(ws, r + 12, 2, "Input / ইনপুট", F_INPUT, FILL_INPUT)
    cell(ws, r + 12, 3, "Formula / সূত্র", F_BOLD, FILL_CALC)
    ws.freeze_panes = "A5"
    page_setup(ws, "3:4", landscape=False)


def build_members(wb):
    ws = wb.create_sheet(S["mem"])
    cols = [("ক্রম", "SL", 6), ("সদস্যের নাম", "Member name", 26), ("রুম", "Room", 8),
            ("মোবাইল", "Mobile", 16), ("অবস্থা", "Status", 12),
            ("আগের মাসের ব্যালেন্স (৳)", "Prev. balance (৳)", 16),
            ("আগের চাল ব্যালেন্স (পট)", "Prev. rice (pot)", 15), ("মন্তব্য", "Remarks", 26)]
    header_block(ws, "সদস্য তালিকা", "Member list", len(cols))
    table_head(ws, 6, cols)
    for i in range(N):
        r = M0 + i
        cell(ws, r, 1, i + 1)
        for c, fmt in ((2, None), (3, None), (4, "@"), (5, None), (6, MONEY), (7, QTY), (8, None)):
            cell(ws, r, c, None, F_INPUT, FILL_INPUT, fmt, LEFT if c in (2, 8) else CENTER)
    list_dv(ws, f"={STATUS_RANGE}", f"E{M0}:E{M1}", "সক্রিয় / প্রাক্তন")
    r = M1 + 1
    cell(ws, r, 1, "মোট", F_BOLD, FILL_TOTAL)
    cell(ws, r, 2, f'=COUNTIFS(B{M0}:B{M1},"<>",E{M0}:E{M1},"{ACTIVE}")&" জন সক্রিয়"',
         F_BOLD, FILL_TOTAL)
    for c in (3, 4, 5, 8):
        cell(ws, r, c, None, F_BOLD, FILL_TOTAL)
    cell(ws, r, 6, f"=SUM(F{M0}:F{M1})", F_BOLD, FILL_TOTAL, MONEY)
    cell(ws, r, 7, f"=SUM(G{M0}:G{M1})", F_BOLD, FILL_TOTAL, QTY)
    cell(ws, r + 2, 1, "আগের মাসের ব্যালেন্স: ধনাত্মক = সদস্যের টাকা জমা আছে, ঋণাত্মক = বকেয়া। "
         "প্রাক্তন সদস্যকে অতিরিক্ত খরচের ভাগ ও ন্যূনতম মিল ধরা হয় না।",
         F_EN, border=False, align=LEFT)
    ws.merge_cells(start_row=r + 2, start_column=1, end_row=r + 2, end_column=len(cols))
    ws.freeze_panes = f"C{M0}"
    page_setup(ws)


def build_log(wb, key, title_bn, title_en, cols, nrows, inputs, total_cols, name_col=None,
              dvs=()):
    """Generic transaction log: SL + input columns, total row at the bottom."""
    ws = wb.create_sheet(S[key])
    header_block(ws, title_bn, title_en, len(cols))
    table_head(ws, 6, cols)
    first, last = M0, M0 + nrows - 1
    for i in range(nrows):
        r = first + i
        cell(ws, r, 1, i + 1)
        for c, fmt, align in inputs:
            cell(ws, r, c, None, F_INPUT, FILL_INPUT, fmt, align)
    if name_col:
        list_dv(ws, f"={NAMES}", f"{L(name_col)}{first}:{L(name_col)}{last}",
                "সদস্য শিটের নাম থেকে বাছাই করুন")
    for col, formula, prompt in dvs:
        list_dv(ws, formula, f"{L(col)}{first}:{L(col)}{last}", prompt)
    tr = last + 1
    for c in range(1, len(cols) + 1):
        cell(ws, tr, c, None, F_BOLD, FILL_TOTAL)
    ws.cell(row=tr, column=2, value="সর্বমোট (Total)")
    for c, fmt in total_cols:
        x = ws.cell(row=tr, column=c, value=f"=SUM({L(c)}{first}:{L(c)}{last})")
        x.number_format = fmt
    ws.freeze_panes = f"A{M0}"
    page_setup(ws)
    return ws, first, last, tr


def build_grid(wb, key, title_bn, title_en, total_bn, total_en, note):
    """Member x day grid (meal or rice)."""
    ws = wb.create_sheet(S[key])
    last_col = 2 + 31 + 1
    header_block(ws, title_bn, title_en, last_col)
    cell(ws, 6, 1, "ক্রম", F_HEAD, FILL_HEAD)
    cell(ws, 7, 1, "SL", F_HEAD_EN, FILL_HEAD2)
    cell(ws, 6, 2, "নাম / তারিখ →", F_HEAD, FILL_HEAD)
    cell(ws, 7, 2, "Name / Date →", F_HEAD_EN, FILL_HEAD2)
    ws.column_dimensions["A"].width = 5
    ws.column_dimensions["B"].width = 20
    for d in range(1, 32):
        c = 2 + d
        cell(ws, 6, c, d, F_HEAD, FILL_HEAD)
        cell(ws, 7, c, f'=IF({d}>{DAYS},"",TEXT(DATE({YEAR},{MON},{d}),"ddd"))',
             F_HEAD_EN, FILL_HEAD2)
        ws.column_dimensions[L(c)].width = 4.6
    tc = last_col
    cell(ws, 6, tc, total_bn, F_HEAD, FILL_HEAD)
    cell(ws, 7, tc, total_en, F_HEAD_EN, FILL_HEAD2)
    ws.column_dimensions[L(tc)].width = 10
    ws.row_dimensions[6].height = 30
    for i in range(N):
        r = M0 + i
        cell(ws, r, 1, i + 1)
        cell(ws, r, 2, member_name(M0 + i), F_BODY, FILL_CALC, align=LEFT)
        for d in range(1, 32):
            cell(ws, r, 2 + d, None, F_INPUT, FILL_INPUT, "General")
        cell(ws, r, tc, f'=IF(B{r}="","",SUM(C{r}:AG{r}))', F_BOLD, FILL_CALC, QTY)
    tr = M1 + 1
    cell(ws, tr, 1, None, F_BOLD, FILL_TOTAL)
    cell(ws, tr, 2, "দৈনিক মোট (Daily total)", F_BOLD, FILL_TOTAL, align=LEFT)
    for d in range(1, 32):
        c = 2 + d
        cell(ws, tr, c, f"=SUM({L(c)}{M0}:{L(c)}{M1})", F_BOLD, FILL_TOTAL, "General")
    cell(ws, tr, tc, f"=SUM({L(tc)}{M0}:{L(tc)}{M1})", F_BOLD, FILL_TOTAL, QTY)

    dv = DataValidation(type="decimal", operator="between", formula1="0", formula2="2",
                        allow_blank=True)
    dv.errorTitle, dv.error = "ভুল মান", "০, ০.৫, ১, ১.৫ বা ২ লিখুন (Enter 0–2)"
    ws.add_data_validation(dv)
    dv.add(f"C{M0}:AG{M1}")
    # grey-out days that are not in this month
    ws.conditional_formatting.add(
        f"C6:AG{tr}", FormulaRule(formula=[f"C$6>{DAYS}"], fill=FILL_OFF, stopIfTrue=True))
    ws.merge_cells(start_row=tr + 2, start_column=1, end_row=tr + 2, end_column=last_col)
    cell(ws, tr + 2, 1, note, F_EN, border=False, align=LEFT)
    ws.freeze_panes = f"C{M0}"
    page_setup(ws)
    return tc


def build_toilet(wb, prefill):
    from datetime import date
    ws = wb.create_sheet(S["toilet"])
    cols = [("ক্রম", "SL", 6), ("তারিখ", "Date", 14),
            ("টয়লেট-১", "T-1", 18), ("অবস্থা", "Status", 11),
            ("টয়লেট-২", "T-2", 18), ("অবস্থা", "Status", 11),
            ("টয়লেট-৩", "T-3", 18), ("অবস্থা", "Status", 11),
            ("মন্তব্য", "Remarks", 28)]
    header_block(ws, "টয়লেট পরিষ্কারের তালিকা", "Toilet cleaning schedule", 13)
    table_head(ws, 6, cols)
    first, last = M0, M0 + 51          # one year of weekly rows
    for i in range(last - first + 1):
        r = first + i
        cell(ws, r, 1, i + 1)
        cell(ws, r, 2, None, F_INPUT, FILL_INPUT, "d-mmm-yyyy")
        for c in (3, 5, 7):
            cell(ws, r, c, None, F_INPUT, FILL_INPUT, align=LEFT)
            cell(ws, r, c + 1, None, F_INPUT, FILL_INPUT)
        cell(ws, r, 9, None, F_INPUT, FILL_INPUT, align=LEFT)
    for c in (3, 5, 7):
        list_dv(ws, f"={NAMES}", f"{L(c)}{first}:{L(c)}{last}", "সক্রিয় সদস্য বাছাই করুন")
        list_dv(ws, f"={TOILET_ST_RANGE}", f"{L(c + 1)}{first}:{L(c + 1)}{last}",
                "সম্পন্ন / বাকি / মিস / বদলি")
    if prefill:
        for i, (d, a, b, c3) in enumerate(TOILET_SCHEDULE):
            r = first + i
            ws.cell(r, 2, date(*d)); ws.cell(r, 3, a); ws.cell(r, 5, b); ws.cell(r, 7, c3)
    rng = f"D{first}:D{last} F{first}:F{last} H{first}:H{last}"
    ws.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=['"সম্পন্ন"'],
                                  fill=PatternFill("solid", fgColor="C6EFCE")))
    ws.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=['"মিস"'],
                                  fill=PatternFill("solid", fgColor="FFC7CE")))

    # per-member duty count (for fair rotation)
    sc = [("সদস্য", "Member", 18), ("মোট দায়িত্ব", "Assigned", 10),
          ("সম্পন্ন", "Done", 9), ("মিস", "Missed", 9)]
    ws.column_dimensions["J"].width = 2
    table_head(ws, 6, sc, start_col=11)
    for i in range(N):
        r, mr = M0 + i, M0 + i
        cell(ws, r, 11, member_name(mr), F_BODY, FILL_CALC, align=LEFT)
        done = "+".join(f'COUNTIFS(${n}${first}:${n}${last},$K{r},${s_}${first}:${s_}${last},"সম্পন্ন")'
                        for n, s_ in (("C", "D"), ("E", "F"), ("G", "H")))
        miss = done.replace('"সম্পন্ন"', '"মিস"')
        cnt = "+".join(f"COUNTIF(${n}${first}:${n}${last},$K{r})" for n in ("C", "E", "G"))
        cell(ws, r, 12, f'=IF($K{r}="","",{cnt})', F_BOLD, FILL_CALC, "0")
        cell(ws, r, 13, f'=IF($K{r}="","",{done})', F_BODY, FILL_CALC, "0")
        cell(ws, r, 14, f'=IF($K{r}="","",{miss})', F_BODY, FILL_CALC, "0")
    nr = M1 + 2
    notes = ["প্রতি সপ্তাহে একদিন ৩ জন সদস্য ৩টি টয়লেট পরিষ্কার করবে।",
             "কাজ শেষে ‘অবস্থা’ ঘরে সম্পন্ন লিখুন; তারিখ পার হলেও না হলে মিস।",
             "কেউ না পারলে লাইন মুছবেন না: অবস্থা ‘বদলি’ দিন, নতুন সদস্যের নাম মন্তব্যে লিখুন।",
             "প্রাক্তন সদস্যকে নতুন দায়িত্ব দেবেন না। ডান পাশের টেবিলে দেখুন কে কয়বার দায়িত্ব পেয়েছে।"]
    for i, t in enumerate(notes):
        ws.merge_cells(start_row=nr + i, start_column=11, end_row=nr + i, end_column=14)
        cell(ws, nr + i, 11, t, F_EN, border=False, align=LEFT)
        ws.row_dimensions[nr + i].height = 28
    ws.freeze_panes = f"C{M0}"
    page_setup(ws)


def build_final(wb, dep, guest, bazar, extra, fine, meal_tc, rice_tc):
    ws = wb.create_sheet(S["final"])
    cols = [
        ("ক্রম", "SL", 5), ("নাম", "Name", 20),
        ("আগের ব্যালেন্স", "Prev. bal.", 11), ("এই মাসে জমা", "Deposit", 11),
        ("মোট জমা", "Total deposit", 11),
        ("নিজের মিল", "Own meals", 9), ("বিলযোগ্য মিল", "Billable", 9),
        ("গেস্ট মিল", "Guest meals", 9),
        ("মিল খরচ", "Meal cost", 11), ("গেস্ট মিল খরচ", "Guest cost", 11),
        ("অতিরিক্ত ভাগ", "Extra share", 11), ("জরিমানা", "Fine", 10),
        ("মোট খরচ", "Total cost", 12), ("ব্যালেন্স", "Balance", 12),
        ("অবস্থা", "Status", 14),
        ("চাল: আগের", "Rice prev.", 9), ("চাল জমা", "Rice dep.", 9),
        ("চাল খরচ", "Rice used", 9), ("চাল ব্যালেন্স", "Rice bal.", 10),
    ]
    header_block(ws, "মাসিক চূড়ান্ত হিসাব", "Monthly final statement", len(cols))

    # ---- summary boxes (rows 6-13)
    T0, T1 = 18, 18 + N - 1          # member table rows
    TT = T1 + 1                      # total row
    dep_f, dep_l = dep
    g_f, g_l = guest
    b_tr = bazar
    x_f, x_l, x_tr = extra
    f_f, f_l, f_tr = fine
    mem = lambda col, r: ref("mem", f"${col}${r}")

    summary = [
        ("মোট বাজার খরচ", "Total market cost", f"={ref('bazar', f'$G${b_tr}')}", MONEY),
        ("মোট মিল (বিলযোগ্য + গেস্ট)", "Total meals", f"=SUM(G{T0}:G{T1})+SUM(H{T0}:H{T1})", QTY),
        ("মিল রেট (৳/মিল)", "Meal rate", "=IF(D7>0,ROUND(D6/D7,2),0)", MONEY2),
        ("মোট অতিরিক্ত খরচ", "Total extra cost", f"={ref('extra', f'$E${x_tr}')}", MONEY),
        ("সক্রিয় সদস্য", "Active members",
         f'=COUNTIFS({NAMES},"<>",{ref("mem", f"$E${M0}:$E${M1}")},"{ACTIVE}")', "0"),
        ("জনপ্রতি অতিরিক্ত", "Extra per member", "=IF(D10>0,ROUND(D9/D10,0),0)", MONEY),
        ("মোট টাকা জমা (এই মাস)", "Deposits this month", f"={ref('dep', f'$D${dep_l + 1}')}", MONEY),
        ("ম্যানেজারের হাতে নগদ", "Cash in hand",
         f'=D12-D6-SUMIFS({ref("extra", f"$E${x_f}:$E${x_l}")},'
         f'{ref("extra", f"$F${x_f}:$F${x_l}")},"পরিশোধিত")', MONEY),
    ]
    cell(ws, 5, 1, "সারসংক্ষেপ (Summary)", F_BOLD, border=False, align=NOWRAP)
    for i, (bn, en, f, fmt) in enumerate(summary):
        r = 6 + i
        ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=2)
        cell(ws, r, 1, bn, F_BODY, align=LEFT)
        cell(ws, r, 2, None)
        cell(ws, r, 3, en, F_EN, align=LEFT)
        cell(ws, r, 4, f, F_BOLD, FILL_TOTAL if i == 2 else FILL_CALC, fmt)
    ws.cell(row=8, column=4).font = Font(name=FONT, size=12, bold=True, color="C00000")

    rice = [
        ("মোট চাল জমা (পট)", "Rice deposited",
         f"=SUM(P{T0}:P{T1})+SUM(Q{T0}:Q{T1})", QTY),
        ("মোট চাল-মিল", "Rice meal count", f"={ref('rice', f'${L(rice_tc)}${M1 + 1}')}", QTY),
        ("প্রতি চাল-মিলে চাল (পট)", "Rice per meal",
         f"=IF(AND({RICEUSED}>0,I7>0),{RICEUSED}/I7,1)", "0.000"),
        ("মোট চাল খরচ (পট)", "Rice used", f"=SUM(R{T0}:R{T1})", QTY),
        ("চাল অবশিষ্ট (পট)", "Rice remaining", "=I6-I9", QTY),
    ]
    cell(ws, 5, 6, "চালের হিসাব (Rice)", F_BOLD, border=False, align=NOWRAP)
    for i, (bn, en, f, fmt) in enumerate(rice):
        r = 6 + i
        ws.merge_cells(start_row=r, start_column=6, end_row=r, end_column=7)
        cell(ws, r, 6, bn, F_BODY, align=LEFT)
        cell(ws, r, 7, None)
        cell(ws, r, 8, en, F_EN, align=LEFT)
        cell(ws, r, 9, f, F_BOLD, FILL_CALC, fmt)

    cell(ws, 5, 11, "অতিরিক্ত খরচ খাতভিত্তিক (Extra by category)", F_BOLD, border=False, align=NOWRAP)
    for i in range(12):
        r, c = 6 + i % 6, 11 + (i // 6) * 3
        ws.merge_cells(start_row=r, start_column=c, end_row=r, end_column=c + 1)
        cell(ws, r, c, f"={ref('set', f'$F${5 + i}')}", F_BODY, align=LEFT)
        cell(ws, r, c + 1, None)
        cell(ws, r, c + 2,
             f"=SUMIFS({ref('extra', f'$E${x_f}:$E${x_l}')},{ref('extra', f'$B${x_f}:$B${x_l}')},"
             f"{ref('set', f'$F${5 + i}')})", F_BODY, FILL_CALC, MONEY)

    # ---- member table
    table_head(ws, 16, cols)
    for i in range(N):
        r, mr = T0 + i, M0 + i
        b = f'$B{r}=""'
        active = f'{mem("E", mr)}="{ACTIVE}"'
        dep_rng = lambda col: ref("dep", f"${col}${dep_f}:${col}${dep_l}")
        g_rng = lambda col: ref("guest", f"${col}${g_f}:${col}${g_l}")
        f_rng = lambda col: ref("fine", f"${col}${f_f}:${col}${f_l}")
        formulas = [
            (1, i + 1, "0"),
            (2, member_name(mr), None),
            (3, f'=IF({b},"",N({mem("F", mr)}))', MONEY),
            (4, f'=IF({b},"",SUMIFS({dep_rng("D")},{dep_rng("C")},$B{r}))', MONEY),
            (5, f'=IF({b},"",C{r}+D{r})', MONEY),
            (6, f'=IF({b},"",N({ref("meal", f"${L(meal_tc)}${mr}")}))', QTY),
            (7, f'=IF({b},"",IF({active},MAX(F{r},{MINMEAL}),F{r}))', QTY),
            (8, f'=IF({b},"",SUMIFS({g_rng("D")},{g_rng("C")},$B{r}))', QTY),
            (9, f'=IF({b},"",ROUND(G{r}*$D$8,0))', MONEY),
            (10, f'=IF({b},"",ROUND(H{r}*($D$8+{GUESTX}),0))', MONEY),
            (11, f'=IF({b},"",IF({active},$D$11,0))', MONEY),
            (12, f'=IF({b},"",SUMIFS({f_rng("E")},{f_rng("C")},$B{r}))', MONEY),
            (13, f'=IF({b},"",I{r}+J{r}+K{r}+L{r})', MONEY),
            (14, f'=IF({b},"",E{r}-M{r})', MONEY),
            (15, f'=IF({b},"",IF(N{r}>0,"পাবে (Refund)",IF(N{r}<0,"দিবে (Due)","সমান (Settled)")))', None),
            (16, f'=IF({b},"",N({mem("G", mr)}))', QTY),
            (17, f'=IF({b},"",SUMIFS({dep_rng("E")},{dep_rng("C")},$B{r}))', QTY),
            (18, f'=IF({b},"",ROUND(N({ref("rice", f"${L(rice_tc)}${mr}")})*$I$8,2))', QTY),
            (19, f'=IF({b},"",P{r}+Q{r}-R{r})', QTY),
        ]
        for c, f, fmt in formulas:
            cell(ws, r, c, f, F_BOLD if c in (13, 14) else F_BODY,
                 FILL_CALC if c in (5, 13, 14, 19) else None, fmt,
                 LEFT if c == 2 else CENTER)
    for c in range(1, len(cols) + 1):
        cell(ws, TT, c, None, F_BOLD, FILL_TOTAL)
    ws.cell(row=TT, column=2, value="সর্বমোট (Total)")
    for c in (3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19):
        x = ws.cell(row=TT, column=c, value=f"=SUM({L(c)}{T0}:{L(c)}{T1})")
        x.number_format = QTY if c in (6, 7, 8, 16, 17, 18, 19) else MONEY
    ws.cell(row=TT, column=15,
            value=f'=COUNTIF(O{T0}:O{T1},"দিবে*")&" জন দিবে"')

    green = Font(name=FONT, size=10, bold=True, color="00803C")
    red = Font(name=FONT, size=10, bold=True, color="C00000")
    for rng in (f"N{T0}:N{T1}", f"S{T0}:S{T1}"):
        ws.conditional_formatting.add(rng, CellIsRule(operator="greaterThan", formula=["0"], font=green))
        ws.conditional_formatting.add(rng, CellIsRule(operator="lessThan", formula=["0"], font=red))
    ws.conditional_formatting.add(f"O{T0}:O{T1}", FormulaRule(formula=[f'LEFT(O{T0},4)="দিবে"'], font=red))
    ws.conditional_formatting.add(f"O{T0}:O{T1}", FormulaRule(formula=[f'LEFT(O{T0},4)="পাবে"'], font=green))

    notes = [
        "মিল রেট = মোট বাজার খরচ ÷ মোট মিল।  মিল খরচ = বিলযোগ্য মিল × মিল রেট।  "
        "গেস্ট মিল খরচ = গেস্ট মিল × (মিল রেট + গেস্ট চার্জ)।",
        "বিলযোগ্য মিল = নিজের মিল, তবে সক্রিয় সদস্যের ক্ষেত্রে ন্যূনতম মিল (সেটিংস) এর কম হলে ন্যূনতম মিল ধরা হয়।",
        "ব্যালেন্স = মোট জমা − মোট খরচ।  সবুজ/ধনাত্মক = সদস্য টাকা পাবে, লাল/ঋণাত্মক = সদস্য টাকা দিবে। "
        "এই ব্যালেন্স পরের মাসের ‘আগের মাসের ব্যালেন্স’ হবে।",
        "চাল খরচ = চাল শিটের মোট × প্রতি চাল-মিলে চাল।  চাল ব্যালেন্স ধনাত্মক = চাল জমা আছে, ঋণাত্মক = চাল বাকি।",
    ]
    for i, t in enumerate(notes):
        r = TT + 2 + i
        ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=len(cols))
        cell(ws, r, 1, t, F_EN, border=False, align=LEFT)
    sr = TT + 8
    for c, t in ((2, "মিল ম্যানেজারের স্বাক্ষর"), (9, "মেস মনিটরের স্বাক্ষর"), (15, "প্রস্তুতের তারিখ")):
        cell(ws, sr, c, "______________________", F_BODY, border=False)
        cell(ws, sr + 1, c, t, F_BODY, border=False)
    cell(ws, sr, 16, f'=IF({PREP}="","",{PREP})', F_BODY, fmt=DATE, border=False)
    ws.freeze_panes = f"C{T0}"
    page_setup(ws, "16:17")
    ws.print_area = f"A1:S{sr + 1}"
    return ws


def build(sample=False):
    wb = Workbook()
    build_settings(wb)
    build_members(wb)
    LC, CC = LEFT, CENTER
    _, dep_f, dep_l, _ = build_log(
        wb, "dep", "টাকা ও চাল জমা", "Deposits (money & rice)",
        [("ক্রম", "SL", 6), ("তারিখ", "Date", 13), ("সদস্যের নাম", "Member", 24),
         ("টাকা (৳)", "Amount (৳)", 13), ("চাল (পট)", "Rice (pot)", 11),
         ("মাধ্যম", "Method", 12), ("গ্রহণকারী", "Received by", 18), ("মন্তব্য", "Remarks", 28)],
        200, [(2, DATE, CC), (3, None, LC), (4, MONEY, CC), (5, QTY, CC), (6, None, CC),
              (7, None, LC), (8, None, LC)],
        [(4, MONEY), (5, QTY)], name_col=3,
        dvs=[(6, f"={PAY_RANGE}", "জমার মাধ্যম")])
    meal_tc = build_grid(wb, "meal", "মিলের হিসাব", "Meal register", "মোট মিল", "Total",
                         "প্রতিদিন: দুপুর = ১ মিল, রাত + সকাল = ১ মিল। দুইবেলা খেলে ২, শুধু একবেলা ১, "
                         "অর্ধেক ০.৫। ফাঁকা = ০। গেস্ট মিল এখানে নয়, ‘গেস্ট মিল’ শিটে লিখুন।")
    _, g_f, g_l, _ = build_log(
        wb, "guest", "গেস্ট মিল", "Guest meals",
        [("ক্রম", "SL", 6), ("তারিখ", "Date", 13), ("যার গেস্ট (সদস্য)", "Host member", 24),
         ("গেস্ট মিল সংখ্যা", "Guest meals", 14), ("গেস্টের নাম/মন্তব্য", "Guest / remarks", 34)],
        60, [(2, DATE, CC), (3, None, LC), (4, QTY, CC), (5, None, LC)],
        [(4, QTY)], name_col=3)
    rice_tc = build_grid(wb, "rice", "চালের হিসাব", "Rice register", "মোট", "Total",
                         "যেদিন যতবার ভাত খেয়েছে সেই সংখ্যা লিখুন (খাতার মতো)। সেটিংসে মাসের মোট রান্না করা চাল (পট) "
                         "দিলে প্রতি চাল-মিলে কত পট তা হিসাব হবে; না দিলে এই সংখ্যাই পট ধরা হবে।")
    bws, b0, b1, b_tr = build_log(
        wb, "bazar", "বাজার খরচ", "Market expenses",
        [("ক্রম", "SL", 6), ("তারিখ", "Date", 13), ("বাজারকারী", "Shopper", 22),
         ("দুপুর মিল", "Lunch meals", 10), ("রাত মিল", "Night meals", 10),
         ("অগ্রিম দেওয়া (৳)", "Advance given", 13), ("বাজার খরচ (৳)", "Market cost", 13),
         ("ফেরত/(বাকি) (৳)", "Return/(due)", 13), ("মন্তব্য", "Remarks", 26)],
        40, [(2, DATE, CC), (3, None, LC), (4, QTY, CC), (5, QTY, CC), (6, MONEY, CC),
             (7, MONEY, CC), (9, None, LC)],
        [(4, QTY), (5, QTY), (6, MONEY), (7, MONEY), (8, MONEY)], name_col=3)
    for r in range(b0, b1 + 1):
        cell(bws, r, 8, f'=IF(F{r}="","",F{r}-G{r})', F_BODY, FILL_CALC, MONEY)
    bws.merge_cells(start_row=b_tr + 2, start_column=1, end_row=b_tr + 2, end_column=9)
    cell(bws, b_tr + 2, 1, "দুপুর/রাত মিল = সেই দিনের বাজারে কতজনের মিল চলবে (বেটি সহ)। "
         "বাজারের বিস্তারিত তালিকার জন্য docs/bazar-list ফর্ম দেখুন।", F_EN, border=False, align=LEFT)

    xws, x0, x1, x_tr = build_log(
        wb, "extra", "অতিরিক্ত খরচ", "Extra / shared expenses",
        [("ক্রম", "SL", 6), ("খাত", "Category", 24), ("বিবরণ", "Description", 30),
         ("তারিখ", "Date", 13), ("টাকা (৳)", "Amount (৳)", 13), ("অবস্থা", "Paid?", 13),
         ("মন্তব্য", "Remarks", 24)],
        40, [(2, None, LC), (3, None, LC), (4, DATE, CC), (5, MONEY, CC), (6, None, CC),
             (7, None, LC)],
        [(5, MONEY)],
        dvs=[(2, f"={CAT_RANGE}", "খরচের খাত"), (6, f"={PAIDST_RANGE}", "পরিশোধ অবস্থা")])
    xws.merge_cells(start_row=x_tr + 1, start_column=1, end_row=x_tr + 1, end_column=4)
    cell(xws, x_tr + 1, 1, "জনপ্রতি অতিরিক্ত (Per member)", F_BOLD, FILL_TOTAL, align=LEFT)
    cell(xws, x_tr + 1, 5, f"={ref('final', '$D$11')}", F_BOLD, FILL_TOTAL, MONEY)
    xws.merge_cells(start_row=x_tr + 3, start_column=1, end_row=x_tr + 3, end_column=7)
    cell(xws, x_tr + 3, 1, "খালা বিল, ওয়াইফাই, বিদ্যুৎ, গ্যাস/খড়ি, সাবান ইত্যাদি — মোট খরচ সক্রিয় সদস্যদের মধ্যে সমান ভাগ হবে। "
         "অপরিশোধিত বিলও ভাগে ধরা হয়।", F_EN, border=False, align=LEFT)

    _, f0, f1, f_tr = build_log(
        wb, "fine", "জরিমানা", "Fines",
        [("ক্রম", "SL", 6), ("তারিখ", "Date", 13), ("সদস্যের নাম", "Member", 24),
         ("কারণ", "Reason", 36), ("টাকা (৳)", "Amount (৳)", 13)],
        30, [(2, DATE, CC), (3, None, LC), (4, None, LC), (5, MONEY, CC)],
        [(5, MONEY)], name_col=3)

    build_toilet(wb, prefill=not sample)
    build_final(wb, (dep_f, dep_l), (g_f, g_l), b_tr, (x0, x1, x_tr), (f0, f1, f_tr),
                meal_tc, rice_tc)
    if sample:
        fill_sample(wb)
    else:
        st, m = wb[S["set"]], wb[S["mem"]]
        st["C7"], st["C8"] = 11, 2026
        for i, n in enumerate(REAL_MEMBERS):
            m.cell(M0 + i, 2, n)
            m.cell(M0 + i, 5, ACTIVE)
    wb.active = wb.sheetnames.index(S["final"])
    return wb


def fill_sample(wb):
    """Fictional demo data so every formula shows a value. Delete before real use."""
    rnd = random.Random(7)
    st = wb[S["set"]]
    st["C10"] = "নমুনা ম্যানেজার"
    from datetime import date
    st["C11"] = date(2025, 11, 1)
    names = [f"নমুনা সদস্য {i}" for i in range(1, 9)]
    m = wb[S["mem"]]
    for i, n in enumerate(names):
        r = M0 + i
        m.cell(r, 2, n)
        m.cell(r, 3, 101 + i // 2)
        m.cell(r, 5, ACTIVE if i < 7 else "প্রাক্তন")
        m.cell(r, 6, rnd.choice([0, 0, 150, -200, 320, -80]))
        m.cell(r, 7, rnd.choice([0, 2, -1.5, 3]))
    meal, rice = wb[S["meal"]], wb[S["rice"]]
    for i in range(8):
        away = range(rnd.randint(5, 25), rnd.randint(26, 31)) if i % 3 == 0 else ()
        for d in range(1, 32):
            if i == 7 and d > 6:  # left early in month: only 5 meals
                continue
            v = 0 if d in away else rnd.choice([2, 2, 2, 2, 1, 1, 1.5, 0])
            if v:
                meal.cell(M0 + i, 2 + d, v)
                rice.cell(M0 + i, 2 + d, v)
    dep = wb[S["dep"]]
    r = M0
    for i, n in enumerate(names):
        for k in range(rnd.choice([1, 2, 2])):
            dep.cell(r, 2, date(2025, 10, 1 + k * 12 + i))
            dep.cell(r, 3, n)
            dep.cell(r, 4, rnd.choice([1500, 2000, 2500, 3000]))
            dep.cell(r, 5, rnd.choice([15, 20, 25]))
            dep.cell(r, 6, rnd.choice(["ক্যাশ", "বিকাশ"]))
            dep.cell(r, 7, "নমুনা ম্যানেজার")
            r += 1
    bz = wb[S["bazar"]]
    for k, d in enumerate(range(1, 31, 2)):
        r = M0 + k
        bz.cell(r, 2, date(2025, 10, d))
        bz.cell(r, 3, names[k % 7])
        bz.cell(r, 4, rnd.randint(10, 14))
        bz.cell(r, 5, rnd.randint(10, 14))
        adv = rnd.choice([800, 900, 1000])
        bz.cell(r, 6, adv)
        bz.cell(r, 7, adv - rnd.randint(-40, 90))
    gs = wb[S["guest"]]
    for k, (d, n, q) in enumerate([(5, 0, 2), (12, 3, 1), (20, 5, 3)]):
        gs.cell(M0 + k, 2, date(2025, 10, d))
        gs.cell(M0 + k, 3, names[n])
        gs.cell(M0 + k, 4, q)
        gs.cell(M0 + k, 5, "বন্ধু")
    ex = wb[S["extra"]]
    items = [("খালা বিল (রাঁধুনি)", "অক্টোবর মাসের বেতন", 4000, "অপরিশোধিত"),
             ("ওয়াইফাই বিল", "অক্টোবর", 1000, "পরিশোধিত"),
             ("বিদ্যুৎ বিল", "সেপ্টেম্বর রিডিং", 3718, "পরিশোধিত"),
             ("খড়ি বিল", "", 950, "পরিশোধিত"),
             ("সাবান/পরিষ্কার সামগ্রী", "হারপিক, ভিম, সাবান", 320, "পরিশোধিত")]
    for k, (c, desc, amt, stt) in enumerate(items):
        r = M0 + k
        ex.cell(r, 2, c); ex.cell(r, 3, desc); ex.cell(r, 4, date(2025, 10, 10 + k * 3))
        ex.cell(r, 5, amt); ex.cell(r, 6, stt)
    fn = wb[S["fine"]]
    fn.cell(M0, 2, date(2025, 10, 18)); fn.cell(M0, 3, names[2])
    fn.cell(M0, 4, "টয়লেট পরিষ্কারের দায়িত্ব পালন করেনি"); fn.cell(M0, 5, 50)


if __name__ == "__main__":
    import os
    here = os.path.dirname(os.path.abspath(__file__))
    build(False).save(os.path.join(here, "mess-monthly-hisab-template.xlsx"))
    build(True).save(os.path.join(here, "mess-monthly-hisab-sample.xlsx"))
    print("ok")
