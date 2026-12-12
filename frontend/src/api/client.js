'use strict';

async function api(path,method='GET',data,signal) {
  const multipart=data instanceof FormData;
  const res=await fetch('api/'+path,{method,headers:{...(!multipart?{'Content-Type':'application/json'}:{}),'X-UniGear-Action':'setup'},
    body:multipart||data===undefined?data:JSON.stringify(data),cache:'no-store',signal});
  const text=await res.text();
  let result;
  try { result=text?JSON.parse(text):null; } catch { result=null; }
  if(!res.ok) {
    const error=new Error(result?.details?.join(' · ') || 'Yêu cầu chưa thực hiện được. Vui lòng thử lại.');
    error.status=res.status; throw error;
  }
  return result;
}
