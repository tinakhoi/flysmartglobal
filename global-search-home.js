(function(){
"use strict";
const form=document.getElementById("fsg-global-search-home-form");
if(!form||window.__FSG_GLOBAL_SEARCH_HOME_INIT__)return;
window.__FSG_GLOBAL_SEARCH_HOME_INIT__=true;
const language=document.getElementById("language"),hidden=document.getElementById("fsg-global-search-home-lang");
function sync(){if(hidden)hidden.value=["en","es","vi"].includes(language?.value)?language.value:"en";}
sync();language?.addEventListener("change",sync);form.addEventListener("submit",sync);
})();