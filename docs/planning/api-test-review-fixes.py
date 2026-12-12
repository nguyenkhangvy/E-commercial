# API tests for the review notes on PR #17 / #19 (backend on localhost:8081, unigear.sql + seed.sql loaded).
#   1. Cancelling an order while the same customer checks out the same variant: no deadlock (no 500).
#   2. Losing the race for the last unit gives an honest message ("sold out"), not an old stock number.
#   3. Admin product review: a new product waits as PENDING until an admin approves it.
# Setup steps use the `mysql` command line client (on PATH) with DB_USERNAME (default unigear_dev) and the
# password in MYSQL_PWD. Balances and stock changed by the script are put back at the end; test products are
# soft-deleted.
# Usage (Git Bash):  MYSQL_PWD=<db password> python docs/planning/api-test-review-fixes.py
import json, os, subprocess, sys, threading, urllib.request, urllib.error, http.cookiejar
sys.stdout.reconfigure(encoding='utf-8')
B = 'http://localhost:8081/unigear/api/v1'
RECIP = {'recipientName': 'Review', 'phone': '0912000009', 'address': '9 Review street'}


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
        r = c.open(req); raw = r.read().decode(); code = r.status
    except urllib.error.HTTPError as e:
        raw = e.read().decode(); code = e.code
    return code, (json.loads(raw) if raw.strip() else None)


def login(email):
    c = client(); call(c, 'POST', '/sessions', {'email': email, 'password': 'Demo123!'}); return c


ok = fail = 0
def check(label, got, expect):
    global ok, fail
    good = got == expect; ok += good; fail += not good
    print(('PASS' if good else 'FAIL'), f'{label}: {got}' + ('' if good else f'   (expected {expect})'))


def parallel(fns):
    """Start all calls at the same moment (a barrier), return their results in order."""
    res, gate = [None] * len(fns), threading.Barrier(len(fns))
    def run(i, f):
        gate.wait(); res[i] = f()
    ts = [threading.Thread(target=run, args=(i, f)) for i, f in enumerate(fns)]
    for t in ts: t.start()
    for t in ts: t.join()
    return res


stock = lambda v: int(sql(f'select stock from product_variants where variant_id = {v}'))
bal = lambda c: float(call(c, 'GET', '/users/me')[1]['balance'])
detail = lambda r: ' '.join((r[1] or {}).get('details', [])) if r[1] else ''

# Two cheap variants from two different active stores, and the seller of the first one
rows = [l.split('\t') for l in sql(
    "select v.variant_id, p.store_id from product_variants v join products p using(product_id) "
    "join stores s using(store_id) where p.status = 'APPROVED' and s.status = 'ACTIVE' and v.deleted_at is null "
    "and p.deleted_at is null and v.price < 5000000 order by p.store_id, v.variant_id").splitlines()]
VX, store_x = rows[0]
VY = next(v for v, s in rows if s != store_x)
seller_x = sql(f'select u.email from stores s join users u on u.user_id = s.owner_id where s.store_id = {store_x}')
saved_bal = sql("select user_id, balance from users where email in ('customer3@unigear.test', 'customer4@unigear.test')")
saved_stock = {v: stock(v) for v in (VX, VY)}
products = []
try:
    admin, c3, c4, sx, s1, anon = (login('admin@unigear.test'), login('customer3@unigear.test'),
                                   login('customer4@unigear.test'), login(seller_x), login('seller1@unigear.test'), client())
    sql("update users set balance = 500000000 where email in ('customer3@unigear.test', 'customer4@unigear.test')")
    for c in (c3, c4):
        for v in (VX, VY):
            call(c, 'DELETE', f'/cart/items/{v}')

    print('--- 1. Huỷ đơn cũ đúng lúc đặt lại cùng món ---')
    sql(f'update product_variants set stock = 100 where variant_id = {VX}')
    b0, rounds, bad = bal(c4), 15, []
    for i in range(rounds):
        call(c4, 'POST', '/cart/items', {'variantId': VX, 'quantity': 1})
        old = call(c4, 'POST', '/orders', RECIP)[1][0]['orderId']
        call(c4, 'POST', '/cart/items', {'variantId': VX, 'quantity': 1})
        who = c4 if i % 2 == 0 else sx                      # the customer or the seller cancels the old order
        res = parallel([lambda: call(who, 'PATCH', f'/orders/{old}', {'status': 'CANCELLED', 'reason': 'test'}),
                        lambda: call(c4, 'POST', '/orders', RECIP)])
        if (res[0][0], res[1][0]) != (200, 201):
            bad.append((res[0][0], res[1][0]))
        call(c4, 'PATCH', f'/orders/{old}', {'status': 'CANCELLED'})          # clean up whatever happened
        if res[1][0] == 201:
            call(c4, 'PATCH', f"/orders/{res[1][1][0]['orderId']}", {'status': 'CANCELLED'})
        call(c4, 'DELETE', f'/cart/items/{VX}')
    check(f'{rounds} vòng huỷ + đặt hàng cùng lúc đều thành công', bad, [])
    check('kho về đúng 100 (không mất, không dư)', stock(VX), 100)
    check('tiền về đúng như cũ sau khi huỷ hết', round(bal(c4) - b0, 2), 0.0)

    print('--- 2. Tranh món cuối: thông báo cho người thua ---')
    for rnd in (1, 2):
        sql(f'update product_variants set stock = 1 where variant_id = {VY}')
        call(c3, 'POST', '/cart/items', {'variantId': VY, 'quantity': 1})
        call(c4, 'POST', '/cart/items', {'variantId': VY, 'quantity': 1})
        res = parallel([lambda: call(c3, 'POST', '/orders', RECIP), lambda: call(c4, 'POST', '/orders', RECIP)])
        check(f'vòng {rnd}: 1 đơn thành công, 1 lần 400', sorted(r[0] for r in res), [201, 400])
        lose = next((r for r in res if r[0] == 400), None)
        msg = detail(lose) if lose else ''
        check(f'vòng {rnd}: báo "sold out", không báo số tồn cũ', ('sold out' in msg, 'only 1 left' in msg.lower()), (True, False))
        print('      ->', msg)
        for i, r in enumerate(res):
            if r[0] == 201:
                call((c3, c4)[i], 'PATCH', f"/orders/{r[1][0]['orderId']}", {'status': 'CANCELLED'})
        for c in (c3, c4):
            call(c, 'DELETE', f'/cart/items/{VY}')

    print('--- 3. Admin duyệt sản phẩm mới ---')
    cat = int(sql('select min(category_id) from categories'))
    def new_product(name):
        code, p = call(s1, 'POST', '/products', {'categoryId': cat, 'name': name, 'description': 'review test',
                        'options': [{'name': 'Màu', 'values': ['Đen', 'Trắng']}],
                        'variants': [{'price': 100000, 'stock': 5, 'options': {'Màu': m}} for m in ('Đen', 'Trắng')]})
        if code == 201:
            products.append(p['productId'])
        return code, p
    code, p = new_product('Review approval test')
    check('seller tạo sản phẩm -> 201, trạng thái PENDING', (code, (p or {}).get('status')), (201, 'PENDING'))
    pid = p['productId']
    check('chưa duyệt: khách mở chi tiết -> 404', call(anon, 'GET', f'/products/{pid}')[0], 404)
    found = call(anon, 'GET', '/products?productName=Review%20approval%20test')[1] or []
    check('chưa duyệt: không hiện khi tìm kiếm', any(x['productId'] == pid for x in found), False)
    mine = {x['productId']: x['status'] for x in call(s1, 'GET', '/stores/me/products')[1]}
    check('seller vẫn thấy sản phẩm của mình với trạng thái PENDING', mine.get(pid), 'PENDING')
    check('khách gọi API duyệt -> 403', call(c3, 'PATCH', f'/admin/products/{pid}', {'status': 'APPROVED'})[0], 403)
    check('seller gọi API duyệt -> 403', call(s1, 'PATCH', f'/admin/products/{pid}', {'status': 'APPROVED'})[0], 403)
    pend = call(admin, 'GET', '/admin/products?status=PENDING')
    pend_ids = [x['productId'] for x in pend[1]] if isinstance(pend[1], list) else []
    check('admin lọc ?status=PENDING thấy sản phẩm mới', (pend[0], pid in pend_ids), (200, True))
    check('admin lọc status không tồn tại -> 400', call(admin, 'GET', '/admin/products?status=ABC')[0], 400)
    code, d = call(admin, 'GET', f'/admin/products/{pid}')
    check('admin xem chi tiết sản phẩm PENDING (có biến thể)', (code, len((d or {}).get('variants', []))), (200, 2))
    res = parallel([lambda: call(admin, 'PATCH', f'/admin/products/{pid}', {'status': 'APPROVED'})] * 2)
    codes = sorted(r[0] for r in res)
    check('2 lần duyệt cùng lúc -> 1 lần 200, lần kia bị chặn', (codes[0], codes[1] in (400, 409)), (200, True))
    check('đã duyệt: khách mở chi tiết -> 200', call(anon, 'GET', f'/products/{pid}')[0], 200)
    check('APPROVED -> REJECTED không hợp lệ -> 400', call(admin, 'PATCH', f'/admin/products/{pid}', {'status': 'REJECTED'})[0], 400)
    check('admin ẩn sản phẩm vi phạm (HIDDEN) -> 200', call(admin, 'PATCH', f'/admin/products/{pid}', {'status': 'HIDDEN'})[0], 200)
    check('bị ẩn: khách mở chi tiết -> 404', call(anon, 'GET', f'/products/{pid}')[0], 404)
    check('admin mở lại (APPROVED) -> 200', call(admin, 'PATCH', f'/admin/products/{pid}', {'status': 'APPROVED'})[0], 200)
    check('sản phẩm không tồn tại -> 404', call(admin, 'PATCH', '/admin/products/999999', {'status': 'APPROVED'})[0], 404)
    code, p2 = new_product('Review reject test')
    pid2 = p2['productId']
    code, r = call(admin, 'PATCH', f'/admin/products/{pid2}', {'status': 'REJECTED'})
    check('admin từ chối -> 200, REJECTED', (code, (r or {}).get('status')), (200, 'REJECTED'))
    code, r = call(s1, 'PUT', f'/products/{pid2}', {'categoryId': cat, 'name': 'Review reject test (fixed)', 'description': 'fixed'})
    check('seller sửa sản phẩm bị từ chối -> gửi duyệt lại (PENDING)', (code, (r or {}).get('status')), (200, 'PENDING'))
finally:
    for pid in products:
        call(login('seller1@unigear.test'), 'DELETE', f'/products/{pid}')
    for line in saved_bal.splitlines():
        uid, b = line.split('\t'); sql(f'update users set balance = {b} where user_id = {uid}')
    for v, s in saved_stock.items():
        sql(f'update product_variants set stock = {s} where variant_id = {v}')
    sql("delete c from cart_items c join users u using(user_id) where u.email in ('customer3@unigear.test', 'customer4@unigear.test')")
    print(f'\n{ok} PASS, {fail} FAIL')
