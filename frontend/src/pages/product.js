'use strict';

async function product(page,id,query) {
  const requestedVariant=query.get('variant'),from=query.get('from')||'';
  const returnTo=/^#(?:catalog|san-pham|shop\/\d+)(?:\?|$)/.test(from)?from:'#catalog';
  const p=await api('products/'+id);
  api('shop/products/'+id+'/view','POST',{}).catch(()=>{});
  page.classList.add('buyer-product');
  const shop=await api('stores/'+p.storeId), photo=picture(p.thumbnailUrl,'detail-image',p.name),
    panel=card(), columns=el('div','live-columns'), amount=el('strong','design-price'), stock=el('p','product-media-stock');
  const mediaVariant=el('p','store-catalog-note'), stockDetail=el('small','store-catalog-note');
  const variant=selectField('variant','Phân loại',p.variants.map(v=>[v.variantId,v.name]));
  const select=variant.querySelector('select'), quantity=field('quantity','Số lượng','number',1);
  quantity.querySelector('input').min=1;
  const requested=p.variants.find(v=>[String(v.variantId),v.name.replaceAll(' / ',' • ')].includes(requestedVariant));
  if(requested)select.value=requested.variantId;
  const picker=productOptionPicker(p.variants, value=>{
    select.value=value;
    select.onchange();
  },(p.options||[]).map(o=>o.name));
  if(picker)variant.hidden=true;
  const selection=el('strong'), variantSummary=el('div','product-selection');
  variantSummary.append(selection,stockDetail);
  const stockNotice=el('p','rating-notice','Loại đang chọn đã hết hàng. Bạn có thể chọn màu hoặc đầu kết nối khác.');
  const form=submitForm([el('small','store-catalog-note','Giá bán'),amount,variant,...(picker?[picker.element]:[]),variantSummary,stockNotice,quantity],'Thêm vào giỏ',async d=>{
    if(!requireBuyer())return;
    await api('shop/cart/'+d.variant,'PUT',{quantity:Number(d.quantity),selected:true,add:true});
    location.hash='gio-hang';
  });
  function update(){const v=p.variants.find(x=>String(x.variantId)===select.value);
    amount.textContent=currency(v?.price||0);stock.textContent=v?.stock?'CÒN HÀNG':'TẠM HẾT HÀNG';
    selection.textContent=v?'Đã chọn: '+v.name.replaceAll(' / ',' • '):'Chưa có phân loại';
    mediaVariant.textContent=v?.name.replace(' / ',' • ')||'';
    stockDetail.textContent=v?[v.sku?'Mã loại: '+v.sku:'','Tồn kho: '+v.stock].filter(Boolean).join(' | '):'';
    stock.dataset.available=String(Boolean(v?.stock));
    picker?.update(select.value);
    const src=productVariantImage(p.name,v,p.thumbnailUrl);
    photo.hidden=!src;
    if(src)photo.src=src;
    photo.alt=v?p.name+' · '+v.name:p.name;
    const input=quantity.querySelector('input'),add=form.querySelector('button[type=submit]');
    stockNotice.hidden=Boolean(v?.stock);
    input.max=v?.stock||0;
    input.disabled=!v?.stock;
    if(v?.stock&&input.valueAsNumber>v.stock)input.value=v.stock;
    add.disabled=!v?.stock;
    add.textContent=v?.stock?'Thêm vào giỏ':'Tạm hết hàng';
  }
  select.onchange=()=>{
    const destination=new URLSearchParams(query);
    destination.set('variant',select.value);
    history.replaceState(history.state,'','#p/'+id+'?'+destination);
    update();
  };
  update();
  panel.append(el('h2','',p.name),el('p','store-catalog-note',p.description),form);
  if(!account||role()==='customer'){
    let saved=account&&(await api('shop/saved-products')).includes(p.productId);
    const label=()=>saved?'Bỏ lưu sản phẩm':'Lưu sản phẩm';
    const save=button(label(),async()=>{
      if(!requireBuyer())return;
      await api('shop/saved-products/'+p.productId,saved?'DELETE':'PUT');
      saved=!saved;
      save.textContent=label();
    });
    panel.append(save);
  }
  if(!account||role()==='customer'){
    const actions=el('div','store-actions');
    actions.append(form.querySelector('button[type=submit]'),button('Chat với shop',async()=>{
      if(requireBuyer()) location.hash='tin-nhan/'+(await api('shop/stores/'+shop.storeId+'/room','POST',{})).id;
    }));
    form.append(actions);
  }
  const media=card();
  media.append(el('h2','','Ảnh đang chọn'),photo,mediaVariant,stock);
  columns.classList.add('product-detail-columns');
  columns.append(media,panel);
  const ratings=await api('shop/products/'+id+'/ratings').catch(()=>null);
  const byline=el('p','store-catalog-note');
  byline.append(link(shop.name,'#shop/'+shop.storeId,'product-shop-link'));
  if(ratings?.length)byline.append(' • ★ '+(ratings.reduce((sum,r)=>sum+Number(r.rating),0)/ratings.length).toFixed(1)+' • '+ratings.length+' đánh giá');
  const description=card();
  description.append(el('h2','','Mô tả sản phẩm'),el('p','store-catalog-note',[
    'Cửa hàng: '+shop.name,p.categoryName?'Danh mục: '+p.categoryName:'',p.description
  ].filter(Boolean).join(' • ')));
  page.append(title(p.name),byline,columns,description);
  if(ratings?.length)page.append(managementTable(ratings,[
    ['Khách hàng',rating=>rating.customer_name||'Khách đã mua'],
    ['Đánh giá',rating=>'★ '+rating.rating+(rating.comment?' · '+rating.comment:'')]
  ],[],null,false));
  else page.append(el('p','store-catalog-note',ratings?'Chưa có đánh giá.':'Chưa tải được đánh giá.'));
  page.append(link('Khám phá sản phẩm',returnTo));
}
