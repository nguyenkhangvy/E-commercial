# End-to-end test: shop review with a reason, sending a shop in again, wallet reasons, stars on order lines.
# Run with the backend on localhost:8081 and the seed loaded: python docs/planning/api-test-shop-review.py
# It creates its own accounts, shop and product; the accounts of the seed data are not changed.
import http.cookiejar, json, sys, time, urllib.error, urllib.request
sys.stdout.reconfigure(encoding='utf-8')
B = 'http://localhost:8081/unigear/api/v1'
PW, STAMP = 'Demo123!', str(int(time.time() * 1000))


def call(c, method, path, body=None):
    req = urllib.request.Request(B + path, method=method, data=None if body is None else json.dumps(body).encode(),
                                 headers={'Content-Type': 'application/json'})
    try:
        r = c.open(req); raw = r.read().decode(); code = r.status
    except urllib.error.HTTPError as e:
        raw = e.read().decode(); code = e.code
    return code, (json.loads(raw) if raw.strip() else None)


def login(email):
    c = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    assert call(c, 'POST', '/sessions', {'email': email, 'password': PW})[0] == 200, email
    return c


ok = fail = 0
def check(label, got, expect):
    global ok, fail
    good = got == expect
    ok += good; fail += not good
    print(('PASS' if good else 'FAIL'), f'{label}: {got}' + ('' if good else f' (expected {expect})'))


anon, admin = urllib.request.build_opener(), login('admin@unigear.test')
audit = lambda action, ref: next((a['detail'] for a in call(admin, 'GET', '/admin/audit')[1]
                                  if a['action'] == action and a['reference_id'] == ref), None)

print('--- Duyệt shop kèm lý do ---')
mail = f'shop{STAMP}@unigear.test'
code, shop = call(anon, 'POST', '/stores/register', {
    'account': {'email': mail, 'password': PW, 'fullName': 'Chủ Shop Test', 'phone': '0933444555'},
    'name': 'Shop Test ' + STAMP, 'phone': '0933444555', 'address': '1 Lê Lợi, Huế'})
check('đăng ký mở shop -> 201 PENDING', (code, shop['status']), (201, 'PENDING'))
sid, seller = shop['storeId'], login(mail)
mine = lambda: call(seller, 'GET', '/stores/me')[1]
row = lambda: next(s for s in call(admin, 'GET', '/admin/stores')[1] if s['storeId'] == sid)
owner = call(seller, 'GET', '/users/me')[1]['userId']
check('admin thấy chủ shop', row()['ownerId'], owner)
check('danh sách công khai không lộ chủ shop', {s['ownerId'] for s in call(anon, 'GET', '/stores')[1]}, {None})
check('lý do dài hơn 500 ký tự -> 400',
      call(admin, 'PATCH', f'/admin/stores/{sid}', {'status': 'SUSPENDED', 'reason': 'x' * 501})[0], 400)
check('trả hồ sơ kèm lý do', call(admin, 'PATCH', f'/admin/stores/{sid}',
                                  {'status': 'SUSPENDED', 'reason': 'Thiếu địa chỉ kho'})[1]['status'], 'SUSPENDED')
check('seller đọc được lý do', mine()['reviewReason'], 'Thiếu địa chỉ kho')
check('admin xem lại được lý do', row()['reviewReason'], 'Thiếu địa chỉ kho')
check('audit ghi lý do', audit('STORE_SUSPENDED', f'STORE-{sid}'), 'Thiếu địa chỉ kho')
profile = {'name': 'Shop Test ' + STAMP, 'phone': '0933444555', 'address': '1 Lê Lợi, kho B, Huế'}
code, again = call(seller, 'PUT', '/stores/me', profile)
check('seller sửa và gửi lại -> quay về hàng đợi duyệt', (code, again['status'], again['reviewReason']), (200, 'PENDING', None))
check('customer không được duyệt shop -> 403',
      call(login('customer1@unigear.test'), 'PATCH', f'/admin/stores/{sid}', {'status': 'ACTIVE'})[0], 403)
check('admin duyệt', call(admin, 'PATCH', f'/admin/stores/{sid}', {'status': 'ACTIVE'})[1]['status'], 'ACTIVE')
check('shop đang hoạt động sửa hồ sơ -> vẫn ACTIVE', call(seller, 'PUT', '/stores/me', profile)[1]['status'], 'ACTIVE')
call(admin, 'PATCH', f'/admin/stores/{sid}', {'status': 'SUSPENDED'})
check('khóa không kèm lý do -> không bịa ra lý do', mine()['reviewReason'], None)
call(admin, 'PATCH', f'/admin/stores/{sid}', {'status': 'ACTIVE'})

print('--- Lý do điều chỉnh ví ---')
mail2 = f'khach{STAMP}@unigear.test'
uid = call(anon, 'POST', '/users', {'email': mail2, 'password': PW, 'fullName': 'Khách Test', 'phone': '0911222333'})[1]['userId']
adjust = lambda body: call(admin, 'POST', f'/admin/users/{uid}/wallet-transactions', body)
code, w = adjust({'amount': 500000, 'reason': 'Nạp demo'})
check('cộng tiền kèm lý do -> 201', (code, float(w['balance'])), (201, 500000.0))
check('audit ghi số tiền và lý do', audit('WALLET_ADJUST', f'USER-{uid}'), '500000 • Nạp demo')
check('lý do dài hơn 300 ký tự -> 400', adjust({'amount': 1, 'reason': 'x' * 301})[0], 400)
check('không có lý do vẫn được (như cũ)', adjust({'amount': 100000})[0], 201)

print('--- Số sao trên từng dòng hàng ---')
customer = login(mail2)
pid = call(seller, 'POST', '/products', {'categoryId': 6, 'name': 'Hàng Test ' + STAMP, 'variants': [{'price': 100000, 'stock': 3}]})[1]['productId']
variant = call(admin, 'PATCH', f'/admin/products/{pid}', {'status': 'APPROVED'})[1]['variants'][0]['variantId']
call(customer, 'POST', '/cart/items', {'variantId': variant, 'quantity': 1})
oid = call(customer, 'POST', '/orders', {'recipientName': 'Khách', 'phone': '0911222333', 'address': 'Huế'})[1][0]['orderId']
line = lambda: call(customer, 'GET', f'/orders/{oid}')[1]['items'][0]
for who, status in ((seller, 'CONFIRMED'), (seller, 'SHIPPING'), (customer, 'DELIVERED')):
    call(who, 'PATCH', f'/orders/{oid}', {'status': status})
check('chưa đánh giá -> rating null', line()['rating'], None)
review = lambda: call(customer, 'POST', f"/order-items/{line()['orderItemId']}/review", {'stars': 4, 'comment': 'Ổn'})[0]
check('đánh giá 4 sao -> 201', review(), 201)
check('dòng hàng hiện đúng số sao', line()['rating'], 4)
check('đánh giá lần hai -> 409', review(), 409)
call(seller, 'DELETE', f'/products/{pid}')

print(f'\n{ok} passed, {fail} failed')
sys.exit(1 if fail else 0)
