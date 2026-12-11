// Private staging integration. Intentionally same-origin; never calls partner or demo APIs.
(function (expose) {
  class PetsApiError extends Error {
    constructor(status) {
      super(({400:'Confira as informações preenchidas.',401:'A sessão terminou. Entre novamente no Clube.',403:'Este ambiente não está autorizado a alterar as fichas.',404:'Essa ficha não está disponível nesta conta.'})[status] ||
        'Não foi possível acessar suas fichas agora. Tente novamente.');
      this.name='PetsApiError'; this.status=status;
    }
  }
  function createPetsApi(request = globalThis.fetch.bind(globalThis)) {
    async function json(path, method='GET', value, options={}) {
      let response;
      try {
        response=await request(path,{method,credentials:'same-origin',cache:'no-store',signal:options.signal,
          headers: value===undefined ? {Accept:'application/json'} : {Accept:'application/json','Content-Type':'application/json'},
          ...(value===undefined ? {} : {body:JSON.stringify(value)})});
      } catch(error) {
        if(error?.name==='AbortError')throw error;
        throw new PetsApiError(0);
      }
      if(!response.ok)throw new PetsApiError(response.status);
      try{return await response.json();}catch{throw new PetsApiError(0);}
    }
    const endpoint=id=>'/api/pets/'+encodeURIComponent(String(id));
    return Object.freeze({
      session:options=>json('/api/auth/me','GET',undefined,options),
      list:options=>json('/api/pets','GET',undefined,options),
      create:(pet,options)=>json('/api/pets','POST',pet,options),
      detail:(id,options)=>json(endpoint(id),'GET',undefined,options),
      addRecord:(id,record,options)=>json(endpoint(id)+'/records','POST',record,options)
    });
  }
  expose({createPetsApi,PetsApiError});
})(value=>{if(typeof module!=='undefined'&&module.exports)module.exports=value;else globalThis.DengoPetsAPI=value;});
