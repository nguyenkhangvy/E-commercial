'use strict';
const byId = id => document.getElementById(id);
const el = designElement;
const link = storeLink;
const currencyNumberFormat = new Intl.NumberFormat('vi-VN',{maximumFractionDigits:0});
const currency = n => currencyNumberFormat.format(n)+'đ';
const dateTimeFormat = new Intl.DateTimeFormat('vi-VN',{
  day:'numeric',month:'numeric',year:'numeric',
  hour:'2-digit',minute:'2-digit',hourCycle:'h23'
});
const date = value => {
  const timestamp = new Date(value);
  return Number.isNaN(timestamp.getTime())?timestamp.toString():dateTimeFormat.format(timestamp);
};
const messageClock = new Intl.DateTimeFormat('vi-VN',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function messageTime(value) {
  const sentAt=new Date(value);
  return value!=null&&Number.isFinite(sentAt.getTime())?messageClock.format(sentAt):'';
}
const card = () => el('section','live-card');
const title = t => el('h1','',t);
const primary = 'design-action primary';
const labels = {PENDING:'Chờ xác nhận',CONFIRMED:'Đã xác nhận',SHIPPING:'Đang giao',DELIVERED:'Đã nhận',
  CANCELLED:'Đã hủy',APPROVED:'Đã duyệt',REJECTED:'Đã từ chối',ACTIVE:'Đang hoạt động',SUSPENDED:'Cần bổ sung',
  DISABLED:'Đã khóa',PAYMENT:'Thanh toán',INCOME:'Thu nhập',REFUND:'Hoàn tiền',ADMIN_ADJUST:'Điều chỉnh số dư',
  CUSTOMER:'Người mua',SELLER:'Người bán',ADMIN:'Quản trị viên'};
// Products and complaints use the same status codes with other words
const productLabels = {PENDING:'Chờ duyệt',APPROVED:'Đã duyệt',REJECTED:'Bị từ chối',HIDDEN:'Đã bị ẩn'};
const claimLabels = {PENDING:'Chờ xử lý',APPROVED:'Đã chấp nhận',REJECTED:'Đã từ chối'};
let account=null, renderVersion=0, noticeTimer, nextAfterLogin=null;
const role = () => account?.role.toLowerCase();
function tell(text) {
  const notice=byId('notice');
  notice.textContent=text; notice.hidden=false;
  clearTimeout(noticeTimer); noticeTimer=setTimeout(()=>notice.hidden=true,5500);
}
function button(label,task,style='design-action') {
  const b=storeButton(label,async()=>{
    b.disabled=true;
    try { await task(); } catch(e) { tell(e.message); } finally { b.disabled=false; }
  },style);
  return b;
}
function field(name,label,type='text',value='') {
  const wrapper=el('label','',label), input=document.createElement('input');
  input.name=name; input.type=type; input.value=value; input.required=true;
  if(type==='password') { input.autocomplete='current-password'; }
  if(type==='tel') { input.pattern='0[0-9]{9}'; input.title='Số điện thoại gồm 10 chữ số, bắt đầu bằng 0'; }
  wrapper.append(input); return wrapper;
}
function textField(name,label,maxLength) {
  const wrapper=el('label','',label), input=el('textarea');
  input.name=name; input.maxLength=maxLength; input.required=true;
  wrapper.append(input); return wrapper;
}
function submitForm(fields,label,handler,pendingLabel=label) {
  const form=el('form','live-form'), submit=el('button',primary,label), error=el('p','','');
  error.setAttribute('role','alert'); error.hidden=true; submit.type='submit';
  form.append(...fields,error,submit);
  form.onsubmit=async e=>{
    e.preventDefault(); if(submit.disabled) return;
    submit.disabled=true; submit.textContent=pendingLabel; error.hidden=true;
    try {await handler(Object.fromEntries(new FormData(form)));} catch(ex){error.textContent=ex.message;error.hidden=false;}
    finally {submit.disabled=false;submit.textContent=label;}
  };
  return form;
}
function selectField(name,label,options) {
  const node=el('label','',label), select=el('select'); select.name=name; select.required=true;
  for(const [v,t] of options) select.add(new Option(t,v));
  node.append(select); return node;
}
function picture(src,cls='thumb',alt='') {
  const img=el('img',cls); img.alt=alt;
  if(src){img.src=src;img.onerror=()=>img.hidden=true;} else img.hidden=true;
  return img;
}
function row(...children) {const r=el('div','live-row');r.append(...children);return r;}
function redirect(hash){ location.replace(hash); }
function redirectToLogin(key = 'customer') {
  nextAfterLogin = {key, hash: location.hash};
  redirect('#dang-nhap/' + key);
}
// Opens (or creates) the customer's conversation with a shop
async function openShopChat(storeId) {
  if(requireBuyer())location.hash='tin-nhan/'+(await api('shop/stores/'+storeId+'/room','POST',{})).id;
}
function requireBuyer() {
  if(!account){redirectToLogin();return false;}
  if(role()!=='customer'){tell('Chức năng này dành cho tài khoản người mua.');redirect('#quan-ly');return false;}
  return true;
}
