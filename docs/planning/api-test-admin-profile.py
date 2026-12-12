# End-to-end test for Admin + Profile APIs (run with the backend on localhost:8081 and the seed loaded).
# Usage: python docs/planning/api-test-admin-profile.py
# NOTE: it approves the PENDING shop ("Tech Newbie Shop"). Reset it afterwards for the demo:
#   UPDATE stores SET status = 'PENDING' WHERE name = 'Tech Newbie Shop';
import json, sys, urllib.request, http.cookiejar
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
    good = got == expect
    ok += good; fail += not good
    print(('PASS' if good else 'FAIL'), f'{label}: {got}' + ('' if good else f' (expected {expect})'))
def login(email, pw='Demo123!'):
    c = client(); code, _ = call(c, 'POST', '/sessions', {'email': email, 'password': pw}); return c, code

anon = client()
admin, _ = login('admin@unigear.test')
cust, _ = login('customer1@unigear.test')
cust2, _ = login('customer2@unigear.test')

print('--- Phần 1: Admin ---')
check('no session -> 401', call(anon, 'POST', '/categories', {'name': 'X'})[0], 401)
check('customer -> 403', call(cust, 'POST', '/categories', {'name': 'X'})[0], 403)
check('blank name -> 400', call(admin, 'POST', '/categories', {'name': ' '})[0], 400)
code, cat = call(admin, 'POST', '/categories', {'name': 'Đồ chơi test'}); check('create category -> 201', code, 201)
check('duplicate (khác hoa/thường) -> 409', call(admin, 'POST', '/categories', {'name': 'đồ chơi TEST'})[0], 409)
check('update category -> 200', call(admin, 'PUT', f"/categories/{cat['categoryId']}", {'name': 'Đồ chơi test 2'})[0], 200)
check('delete category còn sản phẩm -> 400', call(admin, 'DELETE', '/categories/1')[0], 400)
check('delete category rỗng -> 204', call(admin, 'DELETE', f"/categories/{cat['categoryId']}")[0], 204)
check('delete category không tồn tại -> 404', call(admin, 'DELETE', '/categories/99999')[0], 404)
code, pend = call(admin, 'GET', '/admin/stores?status=PENDING'); check('list PENDING stores', (code, [s['status'] for s in pend]), (200, ['PENDING']))
sid = pend[0]['storeId']
check('PENDING -> SUSPENDED (sai) -> 400', call(admin, 'PATCH', f'/admin/stores/{sid}', {'status': 'SUSPENDED'})[0], 400)
check('PENDING -> ACTIVE (duyệt) -> 200', call(admin, 'PATCH', f'/admin/stores/{sid}', {'status': 'ACTIVE'})[1]['status'], 'ACTIVE')
check('ACTIVE -> SUSPENDED -> 200', call(admin, 'PATCH', f'/admin/stores/{sid}', {'status': 'SUSPENDED'})[1]['status'], 'SUSPENDED')
check('SUSPENDED -> ACTIVE -> 200', call(admin, 'PATCH', f'/admin/stores/{sid}', {'status': 'ACTIVE'})[1]['status'], 'ACTIVE')
check('ACTIVE -> PENDING (sai) -> 400', call(admin, 'PATCH', f'/admin/stores/{sid}', {'status': 'PENDING'})[0], 400)
code, users = call(admin, 'GET', '/admin/users'); check('list users', (code, len(users) >= 10), (200, True))
me_admin = call(admin, 'GET', '/users/me')[1]['userId']
check('admin tự khoá mình -> 400', call(admin, 'PATCH', f'/admin/users/{me_admin}', {'status': 'DISABLED'})[0], 400)
c3 = [u for u in users if u['email'] == 'customer3@unigear.test'][0]['userId']
c3_session, _ = login('customer3@unigear.test')            # customer3 is logged in BEFORE being locked
check('khoá customer3 -> 200', call(admin, 'PATCH', f'/admin/users/{c3}', {'status': 'DISABLED'})[1]['status'], 'DISABLED')
check('customer3 đăng nhập bị chặn -> 403', login('customer3@unigear.test')[1], 403)
check('session đang mở của customer3 bị đá ra ngay -> 403', call(c3_session, 'GET', '/users/me')[0], 403)
check('mở khoá customer3 -> 200', call(admin, 'PATCH', f'/admin/users/{c3}', {'status': 'ACTIVE'})[1]['status'], 'ACTIVE')
check('session cũ đã bị huỷ (mở khoá rồi vẫn phải đăng nhập lại) -> 401', call(c3_session, 'GET', '/users/me')[0], 401)
check('status lạ -> 400', call(admin, 'PATCH', f'/admin/users/{c3}', {'status': 'BANNED'})[0], 400)

print('--- Phần 2: Profile ---')
check('GET /users/me không đăng nhập -> 401', call(anon, 'GET', '/users/me')[0], 401)
check('GET /users/me', call(cust, 'GET', '/users/me')[1]['email'], 'customer1@unigear.test')
check('PATCH /users/me', call(cust, 'PATCH', '/users/me', {'fullName': 'Nguyễn Văn An 2', 'phone': '0912345678'})[1]['fullName'], 'Nguyễn Văn An 2')
check('SĐT sai định dạng -> 400', call(cust, 'PATCH', '/users/me', {'fullName': 'A', 'phone': '123'})[0], 400)
call(cust, 'PATCH', '/users/me', {'fullName': 'Nguyễn Văn An', 'phone': '0912000001'})
check('mật khẩu cũ sai -> 400', call(cust, 'PATCH', '/users/me/password', {'oldPassword': 'sai', 'newPassword': 'Moi12345'})[0], 400)
check('đổi mật khẩu -> 204', call(cust, 'PATCH', '/users/me/password', {'oldPassword': 'Demo123!', 'newPassword': 'Moi12345'})[0], 204)
check('đăng nhập mật khẩu cũ -> 401', login('customer1@unigear.test')[1], 401)
c_new, code = login('customer1@unigear.test', 'Moi12345'); check('đăng nhập mật khẩu mới -> 200', code, 200)
check('đổi lại mật khẩu cũ -> 204', call(c_new, 'PATCH', '/users/me/password', {'oldPassword': 'Moi12345', 'newPassword': 'Demo123!'})[0], 204)
addr = lambda d: {'province': 'TP.HCM', 'district': 'Quận 1', 'ward': 'Bến Nghé', 'detail': d}
before = call(cust2, 'GET', '/addresses')[1]
code, a1 = call(cust2, 'POST', '/addresses', {**addr('1 Lê Lợi'), 'isDefault': True}); check('thêm địa chỉ mặc định -> 201', (code, a1['isDefault']), (201, True))
check('địa chỉ cũ không còn mặc định', [a['isDefault'] for a in call(cust2, 'GET', '/addresses')[1] if a['addressId'] != a1['addressId']], [False] * len(before))
check('customer1 sửa địa chỉ của customer2 -> 404', call(cust, 'PUT', f"/addresses/{a1['addressId']}", addr('hack'))[0], 404)
check('customer1 xoá địa chỉ của customer2 -> 404', call(cust, 'DELETE', f"/addresses/{a1['addressId']}")[0], 404)
check('thiếu phường -> 400', call(cust2, 'POST', '/addresses', {**addr('x'), 'ward': ''})[0], 400)
check('sửa địa chỉ của mình -> 200', call(cust2, 'PUT', f"/addresses/{a1['addressId']}", addr('2 Lê Lợi'))[1]['detail'], '2 Lê Lợi')
check('xoá địa chỉ mặc định -> 204', call(cust2, 'DELETE', f"/addresses/{a1['addressId']}")[0], 204)
check('địa chỉ còn lại tự thành mặc định', [a['isDefault'] for a in call(cust2, 'GET', '/addresses')[1]][:1], [True] if before else [])
print(f'\n{ok} passed, {fail} failed')
