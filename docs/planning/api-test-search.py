# API tests for search, filters, sorting and paging (backend on localhost:8081, unigear.sql + seed.sql loaded).
# Every count from the API is compared with the same count computed directly in SQL, so the script does not
# depend on exact seed numbers. Read-only: it changes no data.
# Needs the `mysql` client on PATH and the DB password in MYSQL_PWD (DB_USERNAME defaults to unigear_dev).
# Usage (Git Bash):  MYSQL_PWD=<db password> python docs/planning/api-test-search.py
import json, os, subprocess, sys, urllib.request, urllib.error, urllib.parse, http.cookiejar
sys.stdout.reconfigure(encoding='utf-8')
B = 'http://localhost:8081/unigear/api/v1'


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


def get(c, path, **params):
    """GET with query params -> (status, body, headers)."""
    url = B + path + ('?' + urllib.parse.urlencode(params) if params else '')
    try:
        r = c.open(urllib.request.Request(url)); raw = r.read().decode(); return r.status, json.loads(raw or 'null'), r.headers
    except urllib.error.HTTPError as e:
        raw = e.read().decode(); return e.code, (json.loads(raw) if raw.strip() else None), e.headers


def login(email):
    c = client()
    req = urllib.request.Request(B + '/sessions', method='POST', headers={'Content-Type': 'application/json'},
                                 data=json.dumps({'email': email, 'password': 'Demo123!'}).encode())
    c.open(req)
    return c


ok = fail = 0
def check(label, got, expect):
    global ok, fail
    good = got == expect; ok += good; fail += not good
    print(('PASS' if good else 'FAIL'), f'{label}: {got}' + ('' if good else f'   (expected {expect})'))


total = lambda h: int(h['X-Total-Count'])
PUBLIC = ("from products p join stores s on s.store_id = p.store_id where p.deleted_at is null "
          "and p.status = 'APPROVED' and s.status = 'ACTIVE'")
anon, admin, c1, s1 = client(), login('admin@unigear.test'), login('customer1@unigear.test'), login('seller1@unigear.test')

print('--- Sản phẩm: phân trang ---')
n_public = int(sql(f'select count(*) {PUBLIC}'))
code, items, h = get(anon, '/products')
check('mặc định: trang 1, 20 dòng, tổng = SQL', (code, len(items), h['X-Page'], h['X-Page-Size'], total(h)), (200, 20, '1', '20', n_public))
check('X-Result-Range trang 1 = "1-20"', h['X-Result-Range'], '1-20')
check('X-Total-Pages = ceil(tổng / 20)', int(h['X-Total-Pages']), -(-n_public // 20))
code, items2, h = get(anon, '/products', page=2, size=10)
check('page=2&size=10 -> 10 dòng, "11-20"', (len(items2), h['X-Result-Range']), (10, '11-20'))
seen, page = [], 1
while True:
    code, items, h = get(anon, '/products', page=page, size=50, sort='price:asc')
    seen += [p['productId'] for p in items]
    if page >= int(h['X-Total-Pages']):
        break
    page += 1
check('đi hết các trang: đủ số sản phẩm, không trùng dòng nào', (len(seen), len(set(seen))), (n_public, n_public))
code, items, h = get(anon, '/products', page=999)
check('trang quá cuối -> 200, rỗng, range "0-0"', (code, items, h['X-Result-Range']), (200, [], '0-0'))
for bad in ({'size': 7}, {'size': 0}, {'page': 0}, {'page': 'abc'}):
    check(f'tham số sai {bad} -> 400', get(anon, '/products', **bad)[0], 400)

print('--- Sản phẩm: tìm nhiều trường + 7 bộ lọc ---')
store = sql("select name from stores where status = 'ACTIVE' order by store_id limit 1")
by_store_name = int(sql(f"select count(*) {PUBLIC} and s.name like '%{store}%'"))
check(f'q = tên shop "{store}" -> thấy sản phẩm của shop (tìm theo nhiều trường)', total(get(anon, '/products', q=store)[2]) >= by_store_name, True)
cat = sql('select category_id from categories order by category_id limit 1')
check('categoryId -> đúng số SQL', total(get(anon, '/products', categoryId=cat)[2]), int(sql(f'select count(*) {PUBLIC} and p.category_id = {cat}')))
check('categoryId không tồn tại -> 404', get(anon, '/products', categoryId=999999)[0], 404)
sid = sql("select store_id from stores where status = 'ACTIVE' order by store_id limit 1")
check('storeId -> đúng số SQL', total(get(anon, '/products', storeId=sid)[2]), int(sql(f'select count(*) {PUBLIC} and p.store_id = {sid}')))
in_range = ("exists (select 1 from product_variants v where v.product_id = p.product_id and v.deleted_at is null "
            "and v.price >= 5000000 and v.price <= 20000000)")
check('minPrice=5tr & maxPrice=20tr -> đúng số SQL', total(get(anon, '/products', minPrice=5000000, maxPrice=20000000)[2]),
      int(sql(f'select count(*) {PUBLIC} and {in_range}')))
code, items, h = get(anon, '/products', maxPrice=3000000, size=100)
check('maxPrice=3tr -> giá thấp nhất mỗi sản phẩm <= 3tr', all(p['minPrice'] <= 3000000 for p in items), True)
check('minPrice > maxPrice -> 400 (kiểm tra chéo 2 trường)', get(anon, '/products', minPrice=9, maxPrice=1)[0], 400)
check('giá âm -> 400', get(anon, '/products', minPrice=-1)[0], 400)
check('giá không phải số -> 400', get(anon, '/products', minPrice='abc')[0], 400)
stock = "exists (select 1 from product_variants v where v.product_id = p.product_id and v.deleted_at is null and v.stock > 0)"
check('inStock=true -> đúng số SQL', total(get(anon, '/products', inStock='true')[2]), int(sql(f'select count(*) {PUBLIC} and {stock}')))
check('inStock=false -> đúng số SQL', total(get(anon, '/products', inStock='false')[2]), int(sql(f'select count(*) {PUBLIC} and not {stock}')))
opt = ("exists (select 1 from product_options o join product_option_values ov on ov.option_id = o.option_id "
       "where o.product_id = p.product_id and ov.value = 'Đen')")
check('option=Đen -> đúng số SQL', total(get(anon, '/products', option='Đen')[2]), int(sql(f'select count(*) {PUBLIC} and {opt}')))
combo = int(sql(f'select count(*) {PUBLIC} and p.category_id = {cat} and {stock} and {opt}'))
check('kết hợp categoryId + inStock + option -> đúng số SQL', total(get(anon, '/products', categoryId=cat, inStock='true', option='Đen')[2]), combo)
check('productName (tên cũ của q) vẫn dùng được', total(get(anon, '/products', productName='iPhone')[2]) > 0, True)
check('khách không lọc được status: PENDING không lọt ra', total(get(anon, '/products', status='PENDING')[2]), n_public)

print('--- Sản phẩm: sắp xếp nhiều cột ---')
prices = [p['minPrice'] for p in get(anon, '/products', sort='price:asc', size=100)[1]]
check('sort=price:asc -> giá tăng dần', prices == sorted(prices), True)
prices = [p['minPrice'] for p in get(anon, '/products', sort='price:desc', size=100)[1]]
check('sort=price:desc -> giá giảm dần', prices == sorted(prices, reverse=True), True)
prices = [p['minPrice'] for p in get(anon, '/products', sort='price:asc,name:asc', size=100)[1]]
check('sort=price:asc,name:asc (2 cột) -> 200, giá tăng dần', prices == sorted(prices), True)
check('sort theo cột không cho phép -> 400', get(anon, '/products', sort='password:asc')[0], 400)
check('chiều sort sai -> 400', get(anon, '/products', sort='price:up')[0], 400)
check('chèn SQL vào sort -> 400', get(anon, '/products', sort='price;drop table users')[0], 400)

print('--- Admin: danh sách sản phẩm ---')
check('khách gọi /admin/products -> 403', get(c1, '/admin/products')[0], 403)
n_pending = int(sql("select count(*) from products where deleted_at is null and status = 'PENDING'"))
check('status=PENDING -> đúng số SQL', total(get(admin, '/admin/products', status='PENDING')[2]), n_pending)
check('status sai -> 400', get(admin, '/admin/products', status='ABC')[0], 400)

print('--- Admin: danh sách user (5 bộ lọc) ---')
check('seller gọi /admin/users -> 403', get(s1, '/admin/users')[0], 403)
check('role=SELLER -> đúng số SQL', total(get(admin, '/admin/users', role='SELLER')[2]),
      int(sql("select count(*) from users u join roles r using(role_id) where r.code = 'SELLER'")))
check('q=customer -> đúng số SQL', total(get(admin, '/admin/users', q='customer')[2]),
      int(sql("select count(*) from users where email like '%customer%' or full_name like '%customer%' or phone like '%customer%'")))
check('status=ACTIVE -> đúng số SQL', total(get(admin, '/admin/users', status='active')[2]),
      int(sql("select count(*) from users where status = 'ACTIVE'")))
check('minBalance + maxBalance -> đúng số SQL', total(get(admin, '/admin/users', minBalance=1, maxBalance=1000000000)[2]),
      int(sql('select count(*) from users where balance between 1 and 1000000000')))
bals = [u['balance'] for u in get(admin, '/admin/users', sort='balance:desc,id:asc')[1]]
check('sort=balance:desc -> giảm dần', bals == sorted(bals, reverse=True), True)
check('role sai -> 400', get(admin, '/admin/users', role='BOSS')[0], 400)
check('minBalance > maxBalance -> 400', get(admin, '/admin/users', minBalance=10, maxBalance=1)[0], 400)

print('--- Đơn hàng ---')
uid1 = sql("select user_id from users where email = 'customer1@unigear.test'")
code, items, h = get(c1, '/orders')
check('khách: chỉ thấy đơn của mình, tổng = SQL', (code, total(h)), (200, int(sql(f'select count(*) from orders where user_id = {uid1}'))))
sid1 = sql("select s.store_id from stores s join users u on u.user_id = s.owner_id where u.email = 'seller1@unigear.test'")
code, items, h = get(s1, '/orders', storeId=999)
check('seller: luôn chỉ đơn của shop mình (storeId gửi lên bị bỏ qua)', total(h), int(sql(f'select count(*) from orders where store_id = {sid1}')))
check('admin /admin/orders -> tổng = SQL', total(get(admin, '/admin/orders')[2]), int(sql('select count(*) from orders')))
check('admin status=CANCELLED -> đúng số SQL', total(get(admin, '/admin/orders', status='CANCELLED')[2]),
      int(sql("select count(*) from orders where status = 'CANCELLED'")))
check('admin from/to -> đúng số SQL', total(get(admin, '/admin/orders', **{'from': '2026-12-01', 'to': '2026-12-31'})[2]),
      int(sql("select count(*) from orders where created_at >= '2026-12-01' and created_at < '2027-01-01'")))
tot = "(o.shipping_fee + (select coalesce(sum(oi.quantity * oi.unit_price), 0) from order_items oi where oi.order_id = o.order_id))"
check('admin minTotal=1tr -> đúng số SQL', total(get(admin, '/admin/orders', minTotal=1000000)[2]),
      int(sql(f'select count(*) from orders o where {tot} >= 1000000')))
totals = [o['totalAmount'] for o in get(admin, '/admin/orders', sort='total:desc', size=100)[1]]
check('sort=total:desc -> tổng tiền giảm dần', totals == sorted(totals, reverse=True), True)
check('from sau to -> 400', get(admin, '/admin/orders', **{'from': '2026-12-31', 'to': '2026-12-01'})[0], 400)
check('ngày sai định dạng -> 400', get(admin, '/admin/orders', **{'from': '31/12/2026'})[0], 400)
check('status đơn sai -> 400', get(admin, '/admin/orders', status='LOST')[0], 400)
check('khách gọi /admin/orders -> 403', get(c1, '/admin/orders')[0], 403)
check('admin gọi /orders (danh sách cá nhân) -> 403', get(admin, '/orders')[0], 403)

print(f'\n{ok} PASS, {fail} FAIL')
