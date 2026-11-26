/* Same extension document, no cross-origin frame messaging or data migration. */
(()=>{const mode=new URLSearchParams(location.search).get('embed');if(!['hub','history','evidence','lab','api','kagi'].includes(mode))return;document.body.dataset.embedded=mode;if(mode==='lab'){const h=document.querySelector('h1');if(h)h.textContent='全球视觉搜索实验室';}})();
