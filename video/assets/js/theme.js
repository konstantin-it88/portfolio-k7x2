/* ============ THEME TOGGLE ============ */

function applyTheme(theme){
    document.documentElement.setAttribute("data-theme", theme);

    document.querySelectorAll("[data-theme-btn]").forEach(el => {
        el.classList.toggle("active", el.dataset.themeBtn === theme);
    });

    try{ localStorage.setItem("monitor-theme", theme); }catch(e){}

    if(window.refreshChartColors) window.refreshChartColors();
}

(function initTheme(){
    let saved = "dark";
    try{ saved = localStorage.getItem("monitor-theme") || "dark"; }catch(e){}
    applyTheme(saved);
})();

document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-theme-btn]").forEach(btn => {
        btn.addEventListener("click", () => applyTheme(btn.dataset.themeBtn));
    });
});

/* ============ SIDEBAR COLLAPSE ============ */

function applySidebarState(state){
    document.documentElement.setAttribute("data-sidebar", state);
    try{ localStorage.setItem("monitor-sidebar", state); }catch(e){}
}

(function initSidebar(){
    let saved = "visible";
    try{ saved = localStorage.getItem("monitor-sidebar") || "visible"; }catch(e){}
    applySidebarState(saved);
})();

document.addEventListener("DOMContentLoaded", () => {
    const btn = document.getElementById("sidebarToggle");
    if(btn){
        btn.addEventListener("click", () => {
            const current = document.documentElement.getAttribute("data-sidebar");
            applySidebarState(current === "hidden" ? "visible" : "hidden");
        });
    }
});
/* THEME-SYNC v1: тема из другой вкладки портала применяется сразу */
(function(){window.addEventListener('storage',function(e){if(e.key!=='monitor-theme')return;var t=e.newValue;if(t!=='light'&&t!=='dark')return;document.documentElement.setAttribute('data-theme',t);var b=document.querySelectorAll('[data-theme-btn]');for(var i=0;i<b.length;i++)b[i].classList.toggle('active',b[i].getAttribute('data-theme-btn')===t);if(window.refreshChartColors){try{window.refreshChartColors();}catch(x){}}});})();
