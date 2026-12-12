# End-to-end test for orders paid by wallet (backend on localhost:8081, unigear.sql + seed.sql freshly loaded).
# Usage: python docs/planning/api-test-orders.py
# A few setup steps (top up wallet, rename a product) need SQL. The script runs them with the `mysql` command line
# client using DB_USERNAME / DB_PASSWORD (defaults unigear_dev / empty). If `mysql` is not on PATH it prints the SQL:
# run it in Workbench, then run the script again.
import json, os, subprocess, sys, threading, urllib.request, http.cookiejar
sys.stdout.reconfigure(encoding='utf-8')
B = 'http://localhost:8081/unigear/api/v1'
def client():
    return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def call(c, method, path, body=None):
    req = urllib.request.Request(B + path, method=method, data=None if body is None else json.dumps(body).encode(),
                                 headers={'Content-Type': 'application/json'})
    try:
        r = c.open(req); raw = r.read().decode(); code = r.status
    except urllib.error.HTTPError as e:
        raw = e.read().decode(); code = e.code
    return code, (json.loads(raw) if raw.strip() else None)
ok = fail = 0
def check(label, got, expect):
    global ok, fail
    good = got == expect; ok += good; fail += not good
    print(('PASS' if good else 'FAIL'), f'{label}: {got}' + ('' if good else f' (expected {expect})'))
def login(email):
    c = client(); call(c, 'POST', '/sessions', {'email': email, 'password': 'Demo123!'}); return c
def sql(statement):
    user = os.environ.get('DB_USERNAME', 'unigear_dev'); pw = os.environ.get('DB_PASSWORD', '')
    try:
        out = subprocess.run(['mysql', '-u' + user, '-p' + pw, '-N', '-e', statement, 'unigear'],
                             capture_output=True, text=True, encoding='utf-8')
    except FileNotFoundError:
        print('`mysql` not found. Run this in Workbench, then run the script again:\n  ' + statement); sys.exit(1)
    if out.returncode != 0:
        print('SQL failed:', out.stderr.strip()); sys.exit(1)
    return out.stdout.strip()

RECIPIENT = {'recipientName': 'Test', 'phone': '0912000002', 'address': '1 Test street'}
PRODUCT_NAME = 'Laptop | Gen 2'   # a "|" inside the name must survive the snapshot
VARIANT = 146                     # a variant of store 2 in the seed
product_id = sql(f'select product_id from product_variants where variant_id = {VARIANT}')
sql(f"update products set name = '{PRODUCT_NAME}' where product_id = {product_id}")
sql("update users set balance = 500000000 where email = 'customer2@unigear.test'")
sql(f'update product_variants set stock = 10 where variant_id = {VARIANT}')

c2, s2, anon = login('customer2@unigear.test'), login('seller2@unigear.test'), client()
balance = lambda: call(c2, 'GET', '/users/me')[1]['balance']

print('--- Đặt hàng ---')
check('chưa đăng nhập -> 401', call(anon, 'POST', '/orders', RECIPIENT)[0], 401)
check('seller đặt hàng -> 403', call(s2, 'POST', '/orders', RECIPIENT)[0], 403)
call(c2, 'POST', '/cart/items', {'variantId': VARIANT, 'quantity': 1})
before = balance()
results = []
def place(): results.append(call(c2, 'POST', '/orders', RECIPIENT))
threads = [threading.Thread(target=place) for _ in range(3)]
for t in threads: t.start()
for t in threads: t.join()
codes = sorted(r[0] for r in results)
check('bấm "Đặt hàng" 3 lần cùng lúc -> 1 đơn, 2 lần 400', codes, [201, 400, 400])
order = [r[1][0] for r in results if r[0] == 201][0]
check('trả bằng ví', order['paymentMethod'], 'E_WALLET')
check('ví bị trừ đúng 1 lần', round(before - balance(), 2), order['totalAmount'])
check('kho chỉ trừ 1', sql(f'select stock from product_variants where variant_id = {VARIANT}'), '9')
check('giỏ trống -> 400', call(c2, 'POST', '/orders', RECIPIENT)[0], 400)

print('--- Snapshot tên ---')
item = order['items'][0]
check('tên sản phẩm có "|" giữ nguyên', item['productName'], PRODUCT_NAME)
sql(f"update products set name = 'Renamed later' where product_id = {product_id}")
item = call(c2, 'GET', f"/orders/{order['orderId']}")[1]['items'][0]
check('đổi tên sản phẩm sau khi mua -> đơn cũ vẫn tên cũ', item['productName'], PRODUCT_NAME)
check('tên phân loại vẫn đọc được', bool(item['variantName']), True)

print('--- Trạng thái ---')
oid = order['orderId']
check('khách tự CONFIRMED -> 400', call(c2, 'PATCH', f'/orders/{oid}', {'status': 'CONFIRMED'})[0], 400)
check('seller CONFIRMED', call(s2, 'PATCH', f'/orders/{oid}', {'status': 'CONFIRMED'})[0], 200)
before = balance()
check('khách huỷ đơn CONFIRMED', call(c2, 'PATCH', f'/orders/{oid}', {'status': 'CANCELLED', 'reason': 'changed mind'})[0], 200)
check('huỷ -> hoàn tiền', round(balance() - before, 2), order['totalAmount'])
check('huỷ -> trả kho', sql(f'select stock from product_variants where variant_id = {VARIANT}'), '10')
check('huỷ lần 2 -> 400', call(c2, 'PATCH', f'/orders/{oid}', {'status': 'CANCELLED'})[0], 400)

call(c2, 'POST', '/cart/items', {'variantId': VARIANT, 'quantity': 1})
o2 = call(c2, 'POST', '/orders', RECIPIENT)[1][0]['orderId']
call(s2, 'PATCH', f'/orders/{o2}', {'status': 'CONFIRMED'}); call(s2, 'PATCH', f'/orders/{o2}', {'status': 'SHIPPING'})
check('seller tự DELIVERED -> 400', call(s2, 'PATCH', f'/orders/{o2}', {'status': 'DELIVERED'})[0], 400)
check('khách huỷ khi SHIPPING -> 400', call(c2, 'PATCH', f'/orders/{o2}', {'status': 'CANCELLED'})[0], 400)
seller_before = call(s2, 'GET', '/users/me')[1]['balance']
code, done = call(c2, 'PATCH', f'/orders/{o2}', {'status': 'DELIVERED'})
check('khách bấm đã nhận -> DELIVERED', (code, done['status']), (200, 'DELIVERED'))
check('shop nhận tiền', round(call(s2, 'GET', '/users/me')[1]['balance'] - seller_before, 2), done['totalAmount'])
check('customer1 xem đơn của customer2 -> 404', call(login('customer1@unigear.test'), 'GET', f'/orders/{o2}')[0], 404)

print(f'\n{ok} PASS, {fail} FAIL')
