/* Legacy compatibility entry point. The automatic Universal Website Language Bridge is loaded by index.html. */
(function(window){
  "use strict";
  const bridge=window.FSGUniversalWebsiteLanguageBridge;
  if(bridge&&typeof bridge.refresh==="function")bridge.refresh();
})(window);
