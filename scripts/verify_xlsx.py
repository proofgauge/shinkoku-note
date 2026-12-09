#!/usr/bin/env python3
"""書き出した医療費集計フォームを、国税庁の元ファイルと比べて確かめる（ログイン不要の確認）。
使い方: python3 scripts/verify_xlsx.py <書き出した.xlsx> <国税庁の元の iryouhi_form_v3.1.xlsx>
 1. openpyxl で開けるか・入力欄の値
 2. 入力欄（B〜J列 9〜1003行）と合計の表示値・styles の追加1件・sharedStrings の追加以外が、元ファイルと同じか
 3. LibreOffice（あれば）で開いて再計算した合計が、入力の合計と同じか
"""
import sys, zipfile, re, subprocess, tempfile, os, csv, shutil
out, orig = sys.argv[1], sys.argv[2]
ok = True
def say(c, m):
    global ok
    print(('OK  ' if c else 'NG  ') + m); ok = ok and c
import openpyxl
wb = openpyxl.load_workbook(out); ws = wb['医療費集計フォーム']
rows = [r for r in ws.iter_rows(min_row=9, max_row=1003, min_col=2, max_col=10, values_only=True) if any(v is not None for v in r)]
total = sum(r[6] or 0 for r in rows)
say(len(rows) > 0, 'openpyxl で開けた: 入力 %d 行、支払額の合計 %d' % (len(rows), total))
say(all(isinstance(r[6], int) for r in rows), '支払額はすべて整数')
say(all(all(v in (None, '該当する') for v in r[2:6]) and any(r[2:6]) for r in rows), '区分は「該当する」だけ・各行に1つ以上')
say(all(len(r[0]) <= 10 and len(r[1]) <= 20 for r in rows), '人は10文字・名称は20文字以内')
say(ws.protection.sheet, 'シートの保護はそのまま')
zo, zr = zipfile.ZipFile(out), zipfile.ZipFile(orig)
removed = [n for n in zr.namelist() if n not in zo.namelist()]
say(set(removed) <= {n for n in zr.namelist() if n.startswith(('xl/media/', 'xl/drawings/', '[trash]/'))}, '取り除いたのは画像・描画・[trash] だけ: ' + ', '.join(removed))
same = []; diff = []
for n in zo.namelist():
    if n not in zr.namelist(): diff.append(n); continue
    (same if zo.read(n) == zr.read(n) else diff).append(n)
print('    元と同じ: %d ファイル / 違う: %s' % (len(same), ', '.join(diff)))
allowed = {'xl/sharedStrings.xml', 'xl/worksheets/sheet1.xml', 'xl/workbook.xml', 'xl/styles.xml', '[Content_Types].xml', 'xl/worksheets/sheet2.xml', 'xl/worksheets/_rels/sheet2.xml.rels'}
say(set(diff) <= allowed, '違うのは想定したファイルだけ')
s1o = zo.read('xl/worksheets/sheet1.xml').decode(); s1r = zr.read('xl/worksheets/sheet1.xml').decode()
a = re.sub(r'(<c r="C[34]" s="\d+")>(<f>[^<]*</f>)<v>[^<]*</v>', r'\1 t="str">\2<v/>', s1o)
a = re.sub(r'<c r="([B-J])(\d+)" s="(\d+)"( t="s")?><v>[^<]*</v></c>', lambda m: m.group(0) if not (9 <= int(m.group(2)) <= 1003) else '<c r="%s%s" s="%s"/>' % (m.group(1), m.group(2), '50' if m.group(1) == 'J' else m.group(3)), a)
say(a == s1r, 'シート1: 入力欄と合計の表示値のほかは元と同じ（数式・入力規則・保護・見出し）')
wbo = zo.read('xl/workbook.xml').decode(); wbr = zr.read('xl/workbook.xml').decode()
say(wbo.replace(' fullCalcOnLoad="1"', '') == wbr, 'workbook.xml: 再計算の指定のほかは元と同じ')
sto = zo.read('xl/styles.xml').decode(); stx = zr.read('xl/styles.xml').decode()
m = re.search(r'<cellXfs count="(\d+)">(.*?)</cellXfs>', sto, re.S); mr = re.search(r'<cellXfs count="(\d+)">(.*?)</cellXfs>', stx, re.S)
say(m.group(2).startswith(mr.group(2)) and int(m.group(1)) - int(mr.group(1)) in (0, 1), 'styles.xml: 元の書式はそのまま、日付の書式を最大1つ追加')
sso = zo.read('xl/sharedStrings.xml').decode(); ssr = zr.read('xl/sharedStrings.xml').decode()
say(re.search(r'<sst[^>]*>(.*)</sst>', sso, re.S).group(1).startswith(re.search(r'<sst[^>]*>(.*)</sst>', ssr, re.S).group(1)), 'sharedStrings: 元の文字はそのまま、うしろに追加')
soffice = shutil.which('soffice') or shutil.which('libreoffice')
if soffice:
    d = tempfile.mkdtemp()
    subprocess.run([soffice, '--headless', '--convert-to', 'csv', '--outdir', d, out], capture_output=True, timeout=180)
    f = [x for x in os.listdir(d) if x.endswith('.csv')]
    if f:
        rr = list(csv.reader(open(os.path.join(d, f[0]), encoding='utf-8', errors='replace')))
        c3 = rr[2][2] if len(rr) > 2 and len(rr[2]) > 2 else ''
        say(c3.replace(',', '').replace('円', '').strip() == str(total), 'LibreOffice で開いて再計算した合計（C3）= %s' % c3)
    else: say(False, 'LibreOffice で変換できませんでした')
else: print('--  LibreOffice が無いので再計算の確認は省略')
print('\n結果: ' + ('すべてOK' if ok else 'NGあり')); sys.exit(0 if ok else 1)
