# API test for the automated process (auto-cancel of orders the shop did not confirm in time) and the session
# cookie flags. Start the backend with a short job interval first, e.g. (Git Bash):
#   ORDERS_AUTO_CANCEL_CHECK_EVERY_MS=2000 ORDERS_AUTO_CANCEL_INITIAL_DELAY_MS=2000 ./mvnw spring-boot:run
# Then:  MYSQL_PWD=<db password> python docs/planning/api-test-auto-cancel.py
# The script moves two orders 3 days into the past with SQL and waits for the job. Balances and stock are
# put back at the end.
import json, os, subprocess, sys, time, urllib.request, urllib.error, http.cookiejar
sys.stdout.reconfigure(encoding='utf-8')
B = 'http://localhost:8081/unigear/api/v1'
RECIP = {'recipientName': 'Auto cancel', 'phone': '0912000010', 'address': '10 Job street'}


def sql(statement):
    try:
        out = subprocess.run(['mysql', '--default-character-set=utf8mb4', '-u' + os.environ.get('DB_USERNAME', 'unigear_dev'),
                              '-N', '-B', '-e', statement, 'unigear'], capture_output=True, text=True, encoding='utf-8')
    except FileNotFoundError:
        sys.exit('`mysql` is not on PATH. Add the MySQL bin folder to PATH and run again.')
    if out.returncode != 0:
        sys.exit('SQL failed: ' + out.stderr.strip())
    return out.stdout.strip()


def client():
    return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))


def call(c, method, path, body=None):
    req = urllib.request.Request(B + path, method=method, data=None if body is None else json.dumps(body).encode(),
                                 headers={'Content-Type': 'application/json'})
    try:
        r = c.open(req); raw = r.read().decode(); return r.status, (json.loads(raw) if raw.strip() else None), r.headers
    except urllib.error.HTTPError as e:
        raw = e.read().decode(); return e.code, (json.loads(raw) if raw.strip() else None), e.headers


def login(email):
    c = client(); code, _, headers = call(c, 'POST', '/sessions', {'email': email, 'password': 'Demo123!'})
    return c, headers


ok = fail = 0
def check(label, got, expect):
    global ok, fail
    good = got == expect; ok += good; fail += not good
    print(('PASS' if good else 'FAIL'), f'{label}: {got}' + ('' if good else f'   (expected {expect})'))


print('--- Cookie phiên ---')
c4, headers = login('customer4@unigear.test')
cookie = headers.get('Set-Cookie', '')
check('Set-Cookie có HttpOnly', 'httponly' in cookie.lower(), True)
check('Set-Cookie có SameSite=Lax', 'samesite=lax' in cookie.lower(), True)

V = sql("select v.variant_id from product_variants v join products p using(product_id) join stores s using(store_id) "
        "where p.status = 'APPROVED' and s.status = 'ACTIVE' and v.deleted_at is null and v.price < 5000000 "
        "order by v.variant_id limit 1")
seller = sql(f"select u.email from product_variants v join products p using(product_id) join stores s using(store_id) "
             f"join users u on u.user_id = s.owner_id where v.variant_id = {V}")
uid = sql("select user_id from users where email = 'customer4@unigear.test'")
saved_bal, saved_stock = sql(f'select balance from users where user_id = {uid}'), sql(f'select stock from product_variants where variant_id = {V}')
orders = []
try:
    sql(f'update users set balance = 100000000 where user_id = {uid}; update product_variants set stock = 50 where variant_id = {V}')
    sx, _ = login(seller)
    def place():
        call(c4, 'POST', '/cart/items', {'variantId': int(V), 'quantity': 1})
        code, body, _ = call(c4, 'POST', '/orders', RECIP)
        orders.append(body[0]['orderId']); return body[0]
    old, fresh, confirmed = place(), place(), place()
    call(sx, 'PATCH', f"/orders/{confirmed['orderId']}", {'status': 'CONFIRMED'})
    sql(f"update orders set created_at = now() - interval 3 day where order_id in ({old['orderId']}, {confirmed['orderId']})")
    bal_before, stock_before = float(call(c4, 'GET', '/users/me')[1]['balance']), int(sql(f'select stock from product_variants where variant_id = {V}'))

    print('--- Job tự huỷ đơn shop không xác nhận sau 48 giờ ---')
    status, deadline = None, time.time() + 30
    while time.time() < deadline:
        status = call(c4, 'GET', f"/orders/{old['orderId']}")[1]['status']
        if status == 'CANCELLED':
            break
        time.sleep(1)
    check('đơn PENDING tạo 3 ngày trước -> job tự huỷ', status, 'CANCELLED')
    reason = call(c4, 'GET', f"/orders/{old['orderId']}")[1].get('cancelReason') or ''
    check('lý do huỷ ghi rõ', 'did not confirm' in reason, True)
    check('khách được hoàn đúng số tiền', round(float(call(c4, 'GET', '/users/me')[1]['balance']) - bal_before, 2), round(old['totalAmount'], 2))
    check('đúng 1 dòng REFUND cho đơn này', sql(f"select count(*) from wallet_transactions where order_id = {old['orderId']} and type = 'REFUND'"), '1')
    check('kho được trả lại 1', int(sql(f'select stock from product_variants where variant_id = {V}')) - stock_before, 1)
    time.sleep(3)   # let the job run again: nothing more may happen
    check('job chạy lại không hoàn tiền lần 2', sql(f"select count(*) from wallet_transactions where order_id = {old['orderId']} and type = 'REFUND'"), '1')
    check('đơn PENDING mới tạo -> giữ nguyên', call(c4, 'GET', f"/orders/{fresh['orderId']}")[1]['status'], 'PENDING')
    check('đơn cũ nhưng shop đã xác nhận -> giữ nguyên', call(c4, 'GET', f"/orders/{confirmed['orderId']}")[1]['status'], 'CONFIRMED')
finally:
    for oid in orders:
        call(c4, 'PATCH', f'/orders/{oid}', {'status': 'CANCELLED'})
    sql(f'update users set balance = {saved_bal} where user_id = {uid}; update product_variants set stock = {saved_stock} where variant_id = {V}')
    sql(f'delete from cart_items where user_id = {uid}')
    print(f'\n{ok} PASS, {fail} FAIL')
