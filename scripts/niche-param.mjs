// Opening a demo straight in a client's niche and name:
// /booking/?nicho=cilios&nome=Studio%20Priscila, /menu/?nicho=salgados,
// /shop/?nicho=semijoias. Short Portuguese slugs, no accents (docs/links.md). A
// known slug wins over the visitor's saved choice and becomes it (so it survives
// browsing on); an unknown slug, or none, changes nothing. `nome` sets the business
// name of the brand preview: plain text (pages write it with textContent), control
// characters dropped, spaces collapsed, at most NAME_MAX characters. Both stay on
// the device: analytics sends the path only, never the query. Runs in each page's
// head script, before the saved brand preview is read, so the first paint is right.

export const NICHE_SLUGS = {
  booking: { barbearia: 'barbearia', salao: 'salao', unhas: 'unhas', pet: 'pet', cilios: 'cilios' },
  menu: { hamburgueria: 'burger', pizzaria: 'pizza', acai: 'acai', salgados: 'salgados' },
  shop: { roupas: 'roupas', semijoias: 'semijoias' },
};

// `store` is the localStorage key of the page's brand preview (bk_brand, mn_brand,
// sl_brand); `s` is localStorage inside the head script. A new niche drops the old
// palette so the niche's own default applies.
export const NAME_MAX = 40;
export const nicheParamScript = (page, store) => `try{var U=new URLSearchParams(location.search),q=U.get('nicho'),w=U.get('nome'),M=${JSON.stringify(NICHE_SLUGS[page])},k=q&&Object.prototype.hasOwnProperty.call(M,q);if(w!==null)w=w.replace(/[\\u0000-\\u001f\\u007f]/g,'').replace(/\\s+/g,' ').trim().slice(0,${NAME_MAX});if(k||w){var o=JSON.parse(s.getItem('${store}')||'null')||{};if(k&&o.niche!==M[q]){o.niche=M[q];delete o.pal}if(w)o.name=w;s.setItem('${store}',JSON.stringify(o))}}catch(e){}`;
