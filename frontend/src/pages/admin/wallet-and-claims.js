async function adminWalletPage(page,data,query){
  const accounts=data.accounts.filter(a=>['CUSTOMER','SELLER'].includes(a.code));
  const target=accounts.find(a=>String(a.user_id)===query.get('wallet')||a.email===query.get('wallet'));
  const home=link('Về danh sách ví',adminWallet), ledger=link('Lịch sử giao dịch',adminWallet+'?ledger=1');
  if(query.has('ledger')){
    const entries=await api('shop/admin/ledger');
    managementHeading(page,'Sổ giao dịch ví');
    page.append(el('p','rating-notice','Sổ giao dịch chỉ đọc. Điều chỉnh số dư bằng giao dịch mới có lý do.'),
      managementTable(entries.map(e=>({...e,reference:'GD-'+e.transaction_id,orderReference:e.order_id?'UG'+e.order_id:''})),[
        ['Giao dịch / tham chiếu',e=>e.reference+(e.order_id?' • UG'+e.order_id:'')],
        ['Nghiệp vụ',e=>labels[e.type]||e.type],['Số tiền',e=>currency(e.amount)],
        ['Ví',e=>e.full_name+' • '+e.email],['Thời điểm',e=>date(e.created_at)]
      ],[['type','Loại'],['email','Ví']],null,true,{defaults:{q:query.get('q')||''},dateKey:'created_at',datePosition:2,placeholder:'Mã giao dịch, ví, đơn hàng'}),
      sellerActions(home));
    return;
  }
  if(query.has('result')&&target&&walletReceipt?.target===String(target.user_id)&&walletReceipt.actor===account.id){
    const result=walletReceipt;
    if(result.delta<0){
      sellerResult(page,'Đã trừ tiền demo','Đã trừ '+currency(-result.delta)+' khỏi ví '+target.full_name+
        '. Lý do: '+result.reason+'. Người thực hiện: '+account.name+'.',
        link('Xem giao dịch',adminWallet+'?ledger=1',primary),home);
      return;
    }
    managementHeading(page,'Điều chỉnh ví thành công',target.full_name+' • '+accountCode(target.user_id));
    page.append(managementAmounts('Dấu vết giao dịch',[
      ['Điều chỉnh',(result.delta>0?'+':'')+currency(result.delta)],['Số dư hiện tại',currency(target.balance)]
    ],'Actor: '+account.name+' • Lý do: '+result.reason),
    sellerActions(link('Lịch sử ví',adminWallet+'?ledger=1',primary),home));
    return;
  }
  if(query.has('wallet')&&!target){
    page.append(title('Không tìm thấy ví'),home);
    return;
  }
  const [lines,claims]=await Promise.all([api('shop/orders'),api('shop/claims')]);
  const orders=[...groupSellerOrders(lines).values()];
  const refunds=new Map();
  for(const claim of claims.filter(c=>c.status==='APPROVED')){
    const id=String(claim.order_id);
    refunds.set(id,(refunds.get(id)||0)+Number(claim.refunded||0));
  }
  function held(owner){
    if(owner.code==='CUSTOMER')return 0;
    const shop=data.shops.find(s=>String(s.owner_id)===String(owner.user_id));
    if(!shop)return 0;
    const unique=data.shops.filter(s=>s.name===shop.name).length===1;
    if(!unique&&orders.some(o=>o.store_id==null&&o.shop===shop.name))return null;
    return orders.filter(o=>!['CANCELLED','DELIVERED'].includes(o.status)&&
      (o.store_id!=null?String(o.store_id)===String(shop.store_id):o.shop===shop.name))
      .reduce((sum,order)=>sum+Math.max(0,order.total-(refunds.get(String(order.order_id))||0)),0);
  }
  if(!target){
    managementHeading(page,'Quản lý ví demo','Hai nhóm ví: Người mua • Người bán');
    page.append(el('p','rating-notice','Mọi điều chỉnh số dư đều cần lý do.'),
      managementTable(accounts,[
        ['Chủ ví',a=>a.full_name+' • '+accountCode(a.user_id)],['Nhóm ví',a=>a.code==='SELLER'?'Người bán':'Người mua'],
        ['Dùng được',a=>currency(a.balance)],['Đang chờ',a=>held(a)==null?'—':currency(held(a))],
        ['Thao tác',a=>link('Xem ví',adminWallet+'?wallet='+a.user_id,'design-action seller-table-action')]
      ],[],null,false),sellerActions(ledger));
    return;
  }
  const balance=Number(target.balance), debitMode=query.get('mode')==='debit';
  const direction=debitMode?readOnlyField('direction','Thao tác','DEBIT'):
    selectField('direction','Thao tác',[['credit','CREDIT • Cộng'],['debit','DEBIT • Trừ']]);
  const walletUrl=adminWallet+'?wallet='+encodeURIComponent(target.user_id);
  const targetShop=target.code==='SELLER'?data.shops.find(shop=>String(shop.owner_id)===String(target.user_id)):null;
  const targetName=targetShop?.name||target.full_name;
  const targetField=readOnlyField('target','Ví đích • chỉ đọc',targetName+' • '+target.code);
  const amount=field('amount','Số tiền dương','number'), pending=held(target), reason=field('reason','Lý do bắt buộc');
  Object.assign(amount.querySelector('input'),{min:1,step:1,max:1000000000});
  const isDebit=()=>debitMode||direction.querySelector('select').value==='debit';
  const calculate=()=>Number(amount.querySelector('input').value)*(isDebit()?-1:1);
  const form=managementForm(debitMode?[targetField,amount,reason,direction]:[direction,amount,reason,targetField],
    debitMode?'Xác nhận trừ tiền':'Xác nhận ghi giao dịch',async values=>{
      const delta=calculate(), note=values.reason.trim();
      if(!note||!delta)throw Error('Kiểm tra số tiền và lý do điều chỉnh.');
      if(balance+delta<0){
        const error=el('section');
        const previousTitle=heading.textContent, previousSubtitle=subtitle.textContent;
        heading.textContent='Không thể trừ quá số dư';
        subtitle.textContent='Ví demo • '+target.full_name;
        const alert=el('p','payment-case-notice','Yêu cầu trừ '+currency(-delta)+
          ', nhưng số dư khả dụng là '+currency(balance)+'. Yêu cầu chưa được ghi.');
        alert.setAttribute('role','alert');
        const edit=button('Sửa số tiền',()=>{
          error.remove();
          heading.textContent=previousTitle;
          subtitle.textContent=previousSubtitle;
          form.hidden=false;
          amount.querySelector('input').focus();
        },primary);
        error.append(alert,sellerActions(edit,home));
        form.hidden=true;
        page.append(error);
        edit.focus();
        return;
      }
      await api('shop/wallet','POST',{accountId:target.user_id,amount:delta,reason:note});
      walletReceipt={target:String(target.user_id),actor:account.id,delta,reason:note};
      location.hash=adminWallet+'?wallet='+target.user_id+'&result=1';
    },[home,link(debitMode?'Chuyển sang cộng':'Chuyển sang trừ tiền',walletUrl+(debitMode?'':'&mode=debit'))]);
  const preview=el('div','admin-wallet-preview');
  form.querySelector('.seller-actions').before(preview);
  function refresh(){
    const delta=calculate(), debit=isDebit();
    preview.replaceChildren(managementAmounts(debitMode?'Xem trước':'Xem trước thay đổi',[
      ['Khả dụng trước',currency(balance)],[debit?'Sẽ trừ':'Điều chỉnh CREDIT',currency(delta)],
      ['Khả dụng sau',balance+delta<0?'—':currency(balance+delta)],
      ...(!debitMode?[['Đang chờ',pending==null?'—':currency(pending)]]:[])
    ]));
    if(balance+delta<0)preview.firstChild.append(el('p','rating-notice','Số tiền trừ vượt quá số dư khả dụng.'));
  }
  form.addEventListener('input',refresh);
  refresh();
  managementHeading(page,debitMode?'Trừ tiền demo khỏi ví':target.code==='SELLER'?'Điều chỉnh ví Seller '+targetName:'Cộng / trừ tiền demo',debitMode?
    'Chỉ trừ từ số dư khả dụng.':target.code==='SELLER'?accountCode(target.user_id)+' • SELLER • Chỉ điều chỉnh số dư khả dụng':
    'Ví được chọn: '+target.full_name+' • '+accountCode(target.user_id)+' • '+currency(balance));
  const subtitle=page.lastElementChild,heading=subtitle.previousElementSibling;
  page.append(form);
}

async function adminClaimsPage(page,query){
  const claims=await api('shop/claims'),id=query.get('claim');
  const claim=claims.find(c=>String(c.complaint_id)===id);
  const url=adminClaims+'?claim='+encodeURIComponent(id||'');
  const home=link('Về khiếu nại',adminClaims);
  if(id&&!claim){page.append(title('Không tìm thấy khiếu nại'),home);return;}
  if(claim&&claim.status!=='PENDING'){
    const approved=claim.status==='APPROVED';
    if(query.get('view')==='customer'){
      managementHeading(page,approved?'Khiếu nại đã được giải quyết':'Yêu cầu hoàn tiền đã bị từ chối',
        claimCode(id)+' • Đơn UG'+claim.order_id);
      const result=card();
      result.append(el('h2','','Kết luận'),el('p','',approved?'Đã hoàn '+currency(claim.refunded||0)+' vào ví Customer.':
        'Yêu cầu hoàn tiền đã bị từ chối.'));
      page.append(result,sellerActions(link('Về hồ sơ',url)));
      return;
    }
    managementHeading(page,approved?'Đã duyệt và hoàn tiền':'Đã từ chối yêu cầu hoàn tiền',claimCode(id)+' • Đơn UG'+claim.order_id);
    page.append(el('p','store-catalog-note',approved?'Đã hoàn '+currency(claim.refunded||0)+' vào ví người mua.':'Số dư ví của hai bên được giữ nguyên.'),sellerActions(home));
    return;
  }
  if(claim&&query.get('view')==='refund'){
    const subtitle=claimCode(id)+' • Đơn UG'+claim.order_id;
    managementHeading(page,'Khiếu nại / Xử lý hoàn tiền',subtitle);
    page.append(el('p','store-catalog-note',claim.reason),
      el('p','store-catalog-note',claim.requested==null?'Hoàn theo số tiền còn lại của đơn.':'Số tiền hoàn: '+currency(claim.requested)));
    async function decide(action){
      try{
        await api('shop/claims/'+id+'/decision','POST',{action});
      }catch(error){
        if(action!=='approve'||!error.message.includes('Số dư ví không đủ'))throw error;
        const heading=title('Chưa thể thực hiện hoàn tiền');
        const message=el('p','store-catalog-note','Số dư ví người bán thấp hơn số tiền hoàn. Khiếu nại vẫn đang chờ xử lý.');
        message.setAttribute('role','alert');
        page.replaceChildren(...Array.from(page.children).slice(0,1),heading,
          el('p','store-catalog-note',subtitle),message,
          sellerActions(home,button('Xem lại yêu cầu',()=>render())));
        return;
      }
      await render();
    }
    const approveLabel=claim.requested==null?'Duyệt hoàn tiền':'Duyệt và hoàn '+currency(claim.requested);
    page.append(sellerActions(button(approveLabel,()=>confirmRemoval(page,{
      title:'Duyệt yêu cầu hoàn tiền?',detail:claimCode(id),
      confirmLabel:approveLabel,cancelLabel:'Quay lại',remove:()=>decide('approve')
    }),primary),button('Từ chối yêu cầu',()=>confirmRemoval(page,{
      title:'Từ chối yêu cầu hoàn tiền?',detail:claimCode(id),
      confirmLabel:'Từ chối yêu cầu',cancelLabel:'Quay lại',remove:()=>decide('reject')
    })),link('Đọc chat theo hồ sơ','#quan-ly/hoi-thoai?claim='+id),home));
    return;
  }
  const entries=claim?[claim]:query.get('status')==='pending'?claims.filter(c=>c.status==='PENDING'):claims;
  managementHeading(page,'Khiếu nại giao dịch');
  page.append(managementTable(entries,[
    ['Hồ sơ',c=>link(claimCode(c.complaint_id)+' • UG'+c.order_id,adminClaims+'?claim='+c.complaint_id)],
    ['Vấn đề',c=>c.reason],['Yêu cầu hoàn',c=>c.requested==null?'—':currency(c.requested)],
    ['Trạng thái',c=>c.status]
  ],[],null,false));
  if(claim)page.append(sellerActions(link('Đọc chat theo hồ sơ','#quan-ly/hoi-thoai?claim='+id),
    link('Xem và xử lý hoàn tiền',url+'&view=refund',primary),home));
}
