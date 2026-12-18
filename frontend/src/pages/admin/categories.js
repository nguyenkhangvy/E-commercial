async function categorySettings(page,data,query){
  const cats=await api('shop/admin/categories'), id=query.get('category');
  const selected=cats.find(c=>String(c.category_id)===id);
  const home='#quan-ly/danh-muc', back=link('Về danh sách',home);
  const path=category=>'shop/admin/categories'+(category?'/'+category.category_id:'');
  // The API refuses to delete a category that still has products; the dialog then shows that message
  const remove=category=>button('Xóa danh mục',()=>confirmRemoval(page,{
    title:'Xóa danh mục '+category.name+'?',detail:'Chỉ xóa được danh mục chưa có sản phẩm nào.',
    confirmLabel:'Xóa danh mục',cancelLabel:'Giữ lại',
    remove:async()=>{
      await api(path(category),'DELETE');
      if(location.hash===home)await render();else location.hash=home;
      tell('Đã xóa danh mục '+category.name+'.');
    }
  }),'design-action seller-danger');
  if(id&&!selected){page.append(title('Không tìm thấy danh mục'),back);return;}
  if(!selected&&!query.has('new')){
    const products=new Map();
    for(const p of data.products)products.set(p.category_id,(products.get(p.category_id)||0)+1);
    managementHeading(page,'Quản lý danh mục');
    page.append(managementTable(cats,[
      ['Danh mục',c=>c.name],['Số sản phẩm',c=>products.get(c.category_id)||0],
      ['Thao tác',c=>{const cell=el('div','table-actions');cell.append(link('Sửa',home+'?category='+c.category_id),remove(c));return cell;}]
    ],[],null,false),sellerActions(link('Thêm danh mục',home+'?new=1',primary)));
    return;
  }
  managementHeading(page,selected?'Sửa danh mục':'Thêm danh mục');
  page.append(managementForm([field('name','Tên danh mục','text',selected?.name||'')],'Lưu danh mục',async input=>{
    await api(path(selected),selected?'PUT':'POST',{name:input.name});
    location.hash=home;
    tell('Đã lưu danh mục.');
  },selected?[remove(selected),back]:[back]));
}
