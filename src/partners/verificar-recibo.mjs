// Verificación pública de datos mínimos. El adaptador debe buscar por hash de token,
// aplicar límites de frecuencia y no devolver datos personales.
export function crearVerificadorRecibo({buscarPorToken}){
 return async token=>{
  if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))return {valido:false};
  const r=await buscarPorToken(token);
  if(!r||r.estado!=='emitido')return {valido:false};
  return {valido:true,folio:r.folio,emisor:'GRUPO DRAKON SHOP BARBER S.A.S.'};
 };
}
export function enlaceVerificacion(base,token){
 if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))throw Error('Token inválido');
 const u=new URL(base);if(u.protocol!=='https:'||u.username||u.password)throw Error('URL inválida');
 u.search='';u.hash='';u.searchParams.set('token',token);return u.href;
}
