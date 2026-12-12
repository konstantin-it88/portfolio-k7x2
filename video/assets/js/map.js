/* ==========================================================================
   Карта объекта — интерактивная топология из FPinger (Демо-предприятие.map).
   SVG-полотно с зумом/панорамой. Камеры (зелёные/красные по статусу),
   сетевые узлы (свитчи), линии связей. Клик по камере -> карточка.
   ========================================================================== */

var mapState = {
    loaded: false,
    data: null,
    scale: 0.25,          // начальный зум (полотно ~4000px -> ~1000px)
    tx: 0, ty: 0,         // смещение (панорама)
    dragging: false,
    dragStartX: 0, dragStartY: 0,
    dragMovedX: 0, dragMovedY: 0,
    padding: 80,
    showOnlyDown: false,   // legacy, оставлено для совместимости — фильтрация теперь по слоям ниже
    // слои-фильтры (переключатели в тулбаре): камеры онлайн / офлайн / сетевые узлы
    showUp: true,
    showDown: true,
    showNet: true,
    showZones: false,
    searchQuery: "",
    highlightId: null,
    // --- сенсорный ввод (мобильные) ---
    touchMode: null,      // 'pan' | 'pinch'
    lastTouchX: 0, lastTouchY: 0,
    pinchDist: 0, pinchMidX: 0, pinchMidY: 0,
    tapStartX: 0, tapStartY: 0, tapMoved: 0, tapEl: null,
};

function loadMapPage(){
    var host = document.getElementById("mapCanvasWrap");
    if(!host) return;
    if(mapState.loaded){
        // перезагрузим только статусы (координаты не меняются часто)
        refreshMapStatuses();
        return;
    }
    host.innerHTML = '<div class="empty-note" style="padding:40px;text-align:center;">Загрузка карты...</div>';
    fetch("api.php?endpoint=map", {cache:"no-store"})
        .then(function(r){ return r.json(); })
        .then(function(d){
            if(!d.nodes){
                host.innerHTML = '<div class="empty-note" style="padding:40px;">Не удалось загрузить карту</div>';
                return;
            }
            mapState.data = d;
            mapState.loaded = true;
            fitMapToView();
            renderMap();
        })
        .catch(function(){
            host.innerHTML = '<div class="empty-note" style="padding:40px;">Ошибка загрузки карты</div>';
        });
}

function refreshMapStatuses(){
    // подтянуть свежие статусы, не перерисовывая всё полотно
    fetch("api.php?endpoint=map", {cache:"no-store"})
        .then(function(r){ return r.json(); })
        .then(function(d){
            if(!d.nodes) return;
            var byIp = {};
            d.nodes.forEach(function(n){ if(n.type==="camera") byIp[n.ip]=n.status; });
            mapState.data.nodes.forEach(function(n){
                if(n.type==="camera" && byIp[n.ip]) n.status = byIp[n.ip];
            });
            // обновить классы точек
            (mapState.data.nodes || []).forEach(function(n){
                if(n.type!=="camera") return;
                var el = document.getElementById("mapnode-"+n.id);
                if(el){
                    var down = (n.status === "DOWN");
                    el.setAttribute("class", "map-cam-g " + (down ? "down" : "up"));
                }
            });
        }).catch(function(){});
}

function fitMapToView(){
    var wrap = document.getElementById("mapCanvasWrap");
    var b = mapState.data.bounds;
    if(!wrap || !b) return;
    var w = wrap.clientWidth || 900;
    var h = wrap.clientHeight || 600;
    var mapW = (b.maxX - b.minX) + mapState.padding*2;
    var mapH = (b.maxY - b.minY) + mapState.padding*2;
    var scaleX = w / mapW;
    var scaleY = h / mapH;
    mapState.scale = Math.min(scaleX, scaleY) * 0.95;
    // центрируем
    mapState.tx = (w - mapW*mapState.scale)/2 - (b.minX - mapState.padding)*mapState.scale;
    mapState.ty = (h - mapH*mapState.scale)/2 - (b.minY - mapState.padding)*mapState.scale;
}

function mapSwitchIcon(){
    // иконка сетевого свитча (центр в 0,0): корпус + порты + стрелки
    return '<g class="map-switch-icon" transform="translate(-9,-5)">'
        + '<rect x="0" y="0" width="18" height="10" rx="1.5" class="map-net-body"/>'
        + '<circle cx="3.5" cy="7" r="1" class="map-net-port"/>'
        + '<circle cx="6.5" cy="7" r="1" class="map-net-port"/>'
        + '<circle cx="9.5" cy="7" r="1" class="map-net-port"/>'
        + '<circle cx="12.5" cy="7" r="1" class="map-net-port"/>'
        + '<circle cx="15.5" cy="7" r="1" class="map-net-port"/>'
        + '<path d="M3 3.5 L8 3.5 M6 2 L8 3.5 L6 5" class="map-net-arrow"/>'
        + '<path d="M15 3.5 L10 3.5 M12 2 L10 3.5 L12 5" class="map-net-arrow"/>'
        + '</g>';
}

function mapCameraIcon(){
    // компактная иконка камеры видеонаблюдения (центр в 0,0), масштаб под ~16px
    return '<g class="map-cam-icon" transform="translate(-9,-7)">'
        + '<rect x="0" y="2" width="12" height="9" rx="1.5" class="map-cam-body"/>'
        + '<path d="M12 4.5 L17 2 L17 11 L12 8.5 Z" class="map-cam-body"/>'
        + '<circle cx="6" cy="6.5" r="2.2" class="map-cam-lens"/>'
        + '</g>';
}

function renderMap(){
    var wrap = document.getElementById("mapCanvasWrap");
    if(!wrap || !mapState.data) return;
    var d = mapState.data;

    var nodeById = {};
    d.nodes.forEach(function(n){ nodeById[n.id] = n; });

    // зоны подразделений (bounding box вокруг камер одного shop)
    var zonesSvg = buildZonesSvg(d.nodes);

    // линии связей
    var linksSvg = "";
    // реальные ломаные из FPinger ([Line] -> polylines), не прямые Binded
    (d.polylines || []).forEach(function(pl){
        var p = pl.points || [];
        if(p.length < 2) return;
        var pts = "";
        for(var i=0;i<p.length;i++){ pts += (i?" ":"") + p[i][0] + "," + p[i][1]; }
        var col = "#64748b";   // единый приглушённый цвет линий (не по FPinger)
        // толщина тоньше, чем в файле (1->0.75, 2->1.1, 3->1.45) — чтобы не было жирно
        var raw = pl.thickness || 1;
        var th  = (0.4 + raw*0.35).toFixed(2);
        linksSvg += '<polyline points="'+pts+'" fill="none" stroke="'+col+'" '
            + 'stroke-width="'+th+'" stroke-linejoin="round" stroke-linecap="round" '
            + 'stroke-opacity="0.5" vector-effect="non-scaling-stroke" class="map-line"/>';
    });

    // сетевые узлы (свитчи/хабы) - иконка + подпись (как у камер)
    var netSvg = "";
    d.nodes.forEach(function(n){
        if(n.type!=="network") return;
        if(!mapState.showNet) return;              // слой "Сеть" выключен
        netSvg += '<g class="map-net-g" transform="translate('+n.x+','+n.y+')" '
            + 'data-name="'+escapeMapText(n.name)+'" data-ip="'+escapeMapText(n.ip)+'" '
            + 'onmouseenter="mapTip(event,\''+escapeMapText(n.name)+'\',\''+escapeMapText(n.ip)+'\',null)" '
            + 'onmouseleave="mapTipHide()">'
            + mapSwitchIcon()
            + '<text class="map-net-label" x="0" y="17" text-anchor="middle">'+escapeMapText(n.name)+'</text>'
            + '</g>';
    });

    // камеры - иконки + подписи (подпись видна на достаточном зуме)
    var camSvg = "";
    d.nodes.forEach(function(n){
        if(n.type!=="camera") return;
        var down = (n.status === "DOWN");
        // слои-фильтры: доступные / недоступные
        if(down && !mapState.showDown) return;
        if(!down && !mapState.showUp) return;
        var cls = "map-cam-g " + (down?"down":"up");
        if(mapState.highlightId === n.id) cls += " highlight";
        camSvg += '<g id="mapnode-'+n.id+'" class="'+cls+'" '
            + 'transform="translate('+n.x+','+n.y+')" '
            + 'data-name="'+escapeMapText(n.name)+'" data-ip="'+escapeMapText(n.ip)+'" '
            + 'data-status="'+(down?"DOWN":"UP")+'" data-photo="'+escapeMapText(n.photo||"")+'" '
            + 'oncontextmenu="return false;" '
            + 'ondblclick="return false;" '
            + 'onmouseenter="mapTip(event,\''+escapeMapText(n.name)+'\',\''+escapeMapText(n.ip)+'\',\''+(down?"DOWN":"UP")+'\',\''+escapeMapText(n.photo||"")+'\')" '
            + 'onmouseleave="mapTipHide()">'
            + '<circle class="map-cam-hit" cx="0" cy="0" r="15" fill="transparent"/>'
            + mapCameraIcon()
            + '<text class="map-cam-label" x="0" y="20" text-anchor="middle">'+escapeMapText(n.name)+'</text>'
            + '<text class="map-cam-label map-cam-ip" x="0" y="30" text-anchor="middle">'+escapeMapText(n.ip)+'</text>'
            + '</g>';
    });

    var b = d.bounds;
    var vbW = (b.maxX - b.minX) + mapState.padding*2;
    var vbH = (b.maxY - b.minY) + mapState.padding*2;

    var s = computeMapSummary(d.nodes);
    wrap.innerHTML =
        '<div class="map-toolbar">'
        + '<button class="map-tool-btn" onclick="mapZoom(1.25)" title="Приблизить"><i class="ti ti-plus"></i></button>'
        + '<button class="map-tool-btn" onclick="mapZoom(0.8)" title="Отдалить"><i class="ti ti-minus"></i></button>'
        + '<button class="map-tool-btn" onclick="mapReset()" title="Вписать в экран"><i class="ti ti-focus-centered"></i></button>'
        + '<div class="map-search-wrap">'
        + '<i class="ti ti-search"></i>'
        + '<input id="mapSearchInput" class="map-search" type="text" placeholder="Поиск по имени или IP..." '
        + 'oninput="mapSearchInput(this.value)" value="'+escapeMapText(mapState.searchQuery)+'" autocomplete="off">'
        + '<button id="mapSearchClear" class="map-search-clear" style="display:'+(mapState.searchQuery?"flex":"none")+'" onclick="mapSearchClear()" title="Очистить"><i class="ti ti-x"></i></button>'
        + '</div>'
        + '<button id="mapZonesBtn" class="map-tool-btn map-zones-btn'+(mapState.showZones?" active":"")+'" onclick="mapToggleZones()" title="Зоны подразделений"><i class="ti ti-vector"></i></button>'
        // кнопки-фильтры слоёв с числами (заменили и легенду, и сводку, и старую кнопку "только недоступные")
        + '<div class="map-filters">'
        + '<button class="map-flt all'+((mapState.showUp&&mapState.showDown&&mapState.showNet)?" active":"")+'" onclick="mapShowAllLayers()" title="Показать всё">Все</button>'
        + '<button class="map-flt up'+(mapState.showUp?" active":"")+'" onclick="mapToggleLayer(\'up\')" title="Показать/скрыть доступные камеры">'
        +   mapCamIconSmall() + 'Доступные <b>'+s.up+'</b></button>'
        + '<button class="map-flt down'+(mapState.showDown?" active":"")+'" onclick="mapToggleLayer(\'down\')" title="Показать/скрыть недоступные камеры">'
        +   mapCamIconSmall() + 'Недоступные <b>'+s.down+'</b></button>'
        + '<button class="map-flt net'+(mapState.showNet?" active":"")+'" onclick="mapToggleLayer(\'net\')" title="Показать/скрыть сетевые узлы">'
        +   mapNetIconSmall() + 'Сеть <b>'+s.net+'</b></button>'
        + '</div>'
        + '</div>'
        + '<svg id="mapSvg" width="100%" height="100%">'
        + '<g id="mapViewport">'
        + zonesSvg + linksSvg + netSvg + camSvg
        + '</g></svg>'
        + '<div id="mapTip" class="map-tip" style="display:none;"></div>';

    applyMapTransform();
    attachMapHandlers();
    attachMapTipDrag();
}

function applyMapTransform(){
    var vp = document.getElementById("mapViewport");
    if(vp){
        vp.setAttribute("transform",
            "translate("+mapState.tx+","+mapState.ty+") scale("+mapState.scale+")");
    }
    // подписи камер показываем только на достаточном приближении
    var wrap = document.getElementById("mapCanvasWrap");
    if(wrap){
        if(mapState.scale >= 0.55) wrap.classList.add("map-labels-on");
        else wrap.classList.remove("map-labels-on");
    }
}

function attachMapHandlers(){
    var svg = document.getElementById("mapSvg");
    if(!svg) return;
    // на телефоне убираем нативные жесты браузера (скролл/зум страницы) над картой
    svg.style.touchAction = "none";

    svg.addEventListener("wheel", function(e){
        e.preventDefault();
        var rect = svg.getBoundingClientRect();
        var mx = e.clientX - rect.left;
        var my = e.clientY - rect.top;
        var factor = e.deltaY < 0 ? 1.12 : 0.89;
        zoomAt(mx, my, factor);
    }, {passive:false});

    // ---- сенсорный ввод: пан 1 пальцем, пинч-зум 2 пальцами, тап = инфо ----
    svg.addEventListener("touchstart", function(e){
        var rect = svg.getBoundingClientRect();
        if(e.touches.length === 1){
            var p = _touchXY(e.touches[0], rect);
            mapState.touchMode = "pan";
            mapState.lastTouchX = p.x; mapState.lastTouchY = p.y;
            mapState.tapStartX = p.x; mapState.tapStartY = p.y;
            mapState.tapMoved = 0;
            mapState.tapEl = (e.target && e.target.closest) ? e.target.closest(".map-cam-g, .map-net-g") : null;
        } else if(e.touches.length === 2){
            var a = _touchXY(e.touches[0], rect), b = _touchXY(e.touches[1], rect);
            mapState.touchMode = "pinch";
            mapState.pinchDist = Math.hypot(a.x-b.x, a.y-b.y);
            mapState.pinchMidX = (a.x+b.x)/2; mapState.pinchMidY = (a.y+b.y)/2;
            mapState.tapEl = null;   // жест двумя пальцами — не тап
        }
        e.preventDefault();
    }, {passive:false});

    svg.addEventListener("touchmove", function(e){
        var rect = svg.getBoundingClientRect();
        if(mapState.touchMode === "pan" && e.touches.length === 1){
            var p = _touchXY(e.touches[0], rect);
            var dx = p.x - mapState.lastTouchX, dy = p.y - mapState.lastTouchY;
            mapState.lastTouchX = p.x; mapState.lastTouchY = p.y;
            mapState.tapMoved += Math.abs(dx) + Math.abs(dy);
            mapState.tx += dx; mapState.ty += dy;
            applyMapTransform();
        } else if(mapState.touchMode === "pinch" && e.touches.length === 2){
            var a = _touchXY(e.touches[0], rect), b = _touchXY(e.touches[1], rect);
            var dist = Math.hypot(a.x-b.x, a.y-b.y);
            var midX = (a.x+b.x)/2, midY = (a.y+b.y)/2;
            // пан по смещению середины между пальцами
            mapState.tx += midX - mapState.pinchMidX;
            mapState.ty += midY - mapState.pinchMidY;
            // зум по изменению расстояния, вокруг середины
            if(mapState.pinchDist > 0){ zoomAt(midX, midY, dist / mapState.pinchDist); }
            mapState.pinchDist = dist;
            mapState.pinchMidX = midX; mapState.pinchMidY = midY;
        }
        e.preventDefault();
    }, {passive:false});

    svg.addEventListener("touchend", function(e){
        // тап: был пан одним пальцем, палец почти не двигался, под пальцем — камера/узел
        if(mapState.touchMode === "pan" && mapState.tapMoved < 12){
            if(mapState.tapEl){
                var rect = svg.getBoundingClientRect();
                _mapTipFromEl(mapState.tapEl, rect.left + mapState.tapStartX, rect.top + mapState.tapStartY);
            } else {
                mapTipHideNow();   // тап по пустому месту — скрыть всплывашку
            }
        }
        if(e.touches.length === 0){
            mapState.touchMode = null;
        } else if(e.touches.length === 1){
            // остался один палец после пинча — продолжаем как пан
            var rect2 = svg.getBoundingClientRect();
            var p = _touchXY(e.touches[0], rect2);
            mapState.touchMode = "pan";
            mapState.lastTouchX = p.x; mapState.lastTouchY = p.y;
            mapState.tapEl = null;
        }
    }, {passive:false});

    svg.addEventListener("mousedown", function(e){
        mapState.dragging = true;
        mapState.dragStartX = e.clientX;
        mapState.dragStartY = e.clientY;
        mapState.dragMovedX = 0;
        mapState.dragMovedY = 0;
        svg.style.cursor = "default";
    });
    window.addEventListener("mousemove", function(e){
        if(!mapState.dragging) return;
        var dx = e.clientX - mapState.dragStartX;
        var dy = e.clientY - mapState.dragStartY;
        mapState.dragStartX = e.clientX;
        mapState.dragStartY = e.clientY;
        mapState.dragMovedX += Math.abs(dx);
        mapState.dragMovedY += Math.abs(dy);
        mapState.tx += dx;
        mapState.ty += dy;
        applyMapTransform();
    });
    window.addEventListener("mouseup", function(){
        if(mapState.dragging){
            mapState.dragging = false;
            var svg2 = document.getElementById("mapSvg");
            if(svg2) svg2.style.cursor = "default";
        }
    });
}

var _mapTipScale = 1;
var MAP_TIP_SCALE_MIN = 1, MAP_TIP_SCALE_MAX = 3;
function _applyMapTipScale(){
    var tip = document.getElementById("mapTip");
    if(!tip) return;
    tip.style.transform = (_mapTipScale === 1) ? "" : "scale(" + _mapTipScale.toFixed(3) + ")";
}

function _mapTipKeepInBounds(){
    // не даём увеличенной карточке уехать за край полотна
    var tip = document.getElementById("mapTip");
    var wrap = document.getElementById("mapCanvasWrap");
    if(!tip || !wrap) return;
    var wr = wrap.getBoundingClientRect();
    function cl(v, min, max){ return v < min ? min : (v > max ? max : v); }
    var w = tip.offsetWidth * _mapTipScale, h = tip.offsetHeight * _mapTipScale;
    tip.style.left = cl(tip.offsetLeft, 4, Math.max(4, wr.width  - w - 4)) + "px";
    tip.style.top  = cl(tip.offsetTop,  4, Math.max(4, wr.height - h - 4)) + "px";
}

function mapTipToggleZoom(evt){
    // кнопка-лупа на карточке: увеличить (1.8x) / вернуть обычный размер.
    // Надёжнее двойного тапа — Chrome на Android перехватывает его под свой зум.
    if(evt && evt.stopPropagation) evt.stopPropagation();
    _mapTipScale = (_mapTipScale > 1.05) ? 1 : 1.8;
    _applyMapTipScale();
    _mapTipKeepInBounds();
    var btn = document.getElementById("mapTipZoomBtn");
    if(btn){
        var big = _mapTipScale > 1.05;
        btn.innerHTML = '<i class="ti ' + (big ? "ti-zoom-out" : "ti-zoom-in") + '"></i>';
        btn.title = big ? "Обычный размер" : "Увеличить";
    }
    return false;
}

function attachMapTipDrag(){
    // карточка #mapTip: 1 палец — перетаскивание, 2 пальца — пинч-зум, двойной
    // тап — быстро увеличить/вернуть. stopPropagation, чтобы жесты по карточке не
    // уходили в панораму карты и в свайп-домой (он висит на document).
    var tip = document.getElementById("mapTip");
    var wrap = document.getElementById("mapCanvasWrap");
    if(!tip || !wrap) return;
    tip.style.cursor = "grab";
    tip.style.transformOrigin = "top left";

    // «мост» hover (desktop): пока мышь на самой карточке — не даём ей закрыться.
    // Без этого дотянуться до кнопки-лупы невозможно: уводя мышь с иконки камеры,
    // срабатывал mouseleave -> mapTipHide(), и карточка исчезала по дороге.
    tip.addEventListener("mouseenter", function(){
        if(_mapTipHideTimer){ clearTimeout(_mapTipHideTimer); _mapTipHideTimer = null; }
    });
    tip.addEventListener("mouseleave", function(){
        mapTipHide();   // ушли с карточки — прячем как обычно
    });
    var offX = 0, offY = 0, dragging = false;
    var pinching = false, pinchStartDist = 0, pinchStartScale = 1;
    var tapStartX = 0, tapStartY = 0, tapT = 0, tapMoved = 0, lastTapT = 0, lastTapX = 0, lastTapY = 0;

    function clamp(v, min, max){ return v < min ? min : (v > max ? max : v); }
    function tipW(){ return tip.offsetWidth  * _mapTipScale; }
    function tipH(){ return tip.offsetHeight * _mapTipScale; }
    function dist(a, b){ return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); }
    function moveTo(cx, cy){
        var wr = wrap.getBoundingClientRect();
        var left = clamp(cx - wr.left - offX, 4, Math.max(4, wr.width  - tipW() - 4));
        var top  = clamp(cy - wr.top  - offY, 4, Math.max(4, wr.height - tipH() - 4));
        tip.style.left = left + "px";
        tip.style.top  = top  + "px";
    }
    function keepInBounds(){
        var wr = wrap.getBoundingClientRect();
        var left = clamp(tip.offsetLeft, 4, Math.max(4, wr.width  - tipW() - 4));
        var top  = clamp(tip.offsetTop,  4, Math.max(4, wr.height - tipH() - 4));
        tip.style.left = left + "px";
        tip.style.top  = top  + "px";
    }
    function toggleZoom(){ mapTipToggleZoom(); }

    // --- мышь (desktop): перетаскивание + двойной клик = зум ---
    function onMouseMove(e){ if(dragging) moveTo(e.clientX, e.clientY); }
    function onMouseUp(){
        dragging = false; tip.style.cursor = "grab";
        document.removeEventListener("mousemove", onMouseMove);
        document.removeEventListener("mouseup", onMouseUp);
    }
    tip.addEventListener("mousedown", function(e){
        if(_mapTipHideTimer){ clearTimeout(_mapTipHideTimer); _mapTipHideTimer = null; }
        if(e.target && e.target.closest && e.target.closest(".map-tip-zoom")){ e.stopPropagation(); return; }
        offX = e.clientX - wrap.getBoundingClientRect().left - tip.offsetLeft;
        offY = e.clientY - wrap.getBoundingClientRect().top  - tip.offsetTop;
        dragging = true; tip.style.cursor = "grabbing";
        document.addEventListener("mousemove", onMouseMove);
        document.addEventListener("mouseup", onMouseUp);
        e.preventDefault(); e.stopPropagation();
    });
    tip.addEventListener("dblclick", function(e){ toggleZoom(); e.preventDefault(); e.stopPropagation(); });

    // --- тач: 1 палец — таскать, 2 пальца — пинч, двойной тап — зум/возврат ---
    function onTouchMove(e){
        if(pinching && e.touches.length >= 2){
            var d = dist(e.touches[0], e.touches[1]);
            if(pinchStartDist > 0){
                _mapTipScale = clamp(pinchStartScale * d / pinchStartDist, MAP_TIP_SCALE_MIN, MAP_TIP_SCALE_MAX);
                _applyMapTipScale();
            }
            e.preventDefault();
        } else if(dragging && e.touches.length === 1){
            var t = e.touches[0];
            tapMoved = Math.abs(t.clientX - tapStartX) + Math.abs(t.clientY - tapStartY);
            moveTo(t.clientX, t.clientY);
            e.preventDefault();
        }
    }
    function onTouchEnd(e){
        if(pinching && (!e.touches || e.touches.length < 2)){ pinching = false; keepInBounds(); }
        if(dragging && (!e.touches || e.touches.length === 0)){
            dragging = false;
            // двойной тап убран: Chrome на Android перехватывает его под свой зум
            // страницы и жест срабатывал примерно раз из десяти. Вместо него —
            // кнопка-лупа на карточке (mapTipToggleZoom) + пинч двумя пальцами.
        }
        if(!e.touches || e.touches.length === 0){
            document.removeEventListener("touchmove", onTouchMove);
            document.removeEventListener("touchend", onTouchEnd);
        }
    }
    tip.addEventListener("touchstart", function(e){
        if(_mapTipHideTimer){ clearTimeout(_mapTipHideTimer); _mapTipHideTimer = null; }
        // тап по кнопке-лупе не должен таскать карточку
        if(e.target && e.target.closest && e.target.closest(".map-tip-zoom")){ e.stopPropagation(); return; }
        var wr = wrap.getBoundingClientRect();
        if(e.touches.length >= 2){
            pinching = true; dragging = false;
            pinchStartDist = dist(e.touches[0], e.touches[1]);
            pinchStartScale = _mapTipScale;
        } else {
            var t = e.touches[0];
            offX = t.clientX - wr.left - tip.offsetLeft;
            offY = t.clientY - wr.top  - tip.offsetTop;
            dragging = true; pinching = false;
            tapStartX = t.clientX; tapStartY = t.clientY; tapMoved = 0; tapT = Date.now();
        }
        document.addEventListener("touchmove", onTouchMove, {passive:false});
        document.addEventListener("touchend", onTouchEnd);
        e.stopPropagation();   // жесты по карточке не уходят в панораму/свайп-домой
    }, {passive:true});
}

function zoomAt(mx, my, factor){
    var newScale = mapState.scale * factor;
    if(newScale < 0.05 || newScale > 4) return;
    // сохранить точку под курсором
    mapState.tx = mx - (mx - mapState.tx) * factor;
    mapState.ty = my - (my - mapState.ty) * factor;
    mapState.scale = newScale;
    applyMapTransform();
}

function mapZoom(factor){
    var svg = document.getElementById("mapSvg");
    if(!svg) return;
    var rect = svg.getBoundingClientRect();
    zoomAt(rect.width/2, rect.height/2, factor);
}

function mapReset(){
    fitMapToView();
    applyMapTransform();
}

function mapCamClick(ip, evt){
    // только левый клик (ПКМ/средняя кнопка не открывают карточку)
    if(evt && typeof evt.button === "number" && evt.button !== 0) return;
    // не открывать карточку, если это было перетаскивание
    if(mapState.dragMovedX > 4 || mapState.dragMovedY > 4) return;
    if(typeof openCameraCard === "function") openCameraCard(ip);
}

var _mapTipHideTimer = null;
function mapTip(evt, name, ip, status, photo){
    var tip = document.getElementById("mapTip");
    if(!tip) return;
    // отменяем отложенное скрытие - мышь снова на камере
    if(_mapTipHideTimer){ clearTimeout(_mapTipHideTimer); _mapTipHideTimer = null; }
    var statusHtml = "";
    if(status){
        statusHtml = '<div class="map-tip-status '+(status==="DOWN"?"down":"up")+'">'
            + (status==="DOWN"?"Недоступна":"Доступна")+'</div>';
    }
    // фото-превью только для камер (у которых передан аргумент photo, в т.ч. пустой)
    var photoHtml = "";
    if(typeof photo !== "undefined" && photo !== null){
        if(photo){
            var src = "camera.php?path=photo/" + encodeURIComponent(photo);
            photoHtml = '<div class="map-tip-photo"><img src="'+src+'" alt="фото" loading="lazy"></div>';
        } else {
            photoHtml = '<div class="map-tip-nophoto"><i class="ti ti-photo-off"></i> Нет фото</div>';
        }
    }
    // кнопка-лупа (только для камер — там, где есть фото-превью)
    var zoomBtnHtml = "";
    if(typeof photo !== "undefined" && photo !== null){
        zoomBtnHtml = '<button id="mapTipZoomBtn" class="map-tip-zoom" title="Увеличить" '
            + 'onclick="return mapTipToggleZoom(event);"><i class="ti ti-zoom-in"></i></button>';
    }
    // регистратор, номер канала и Ping — только для камер (у сетевых узлов photo не передан).
    // Данные берём из window.videoipIndex (загружен в cameras.js) — новых запросов НЕТ.
    var vipHtml = "", pingHtml = "";
    if(typeof photo !== "undefined" && photo !== null){
        var vip = (window.videoipIndex || {})[ip] || {};
        if(vip.server != null){
            vipHtml = '<div class="map-tip-vip">Регистратор <b>'+vip.server+'</b> · камера <b>'+vip.num+'</b></div>';
        }
        pingHtml = '<div class="map-tip-ping">'
            + '<button class="card-ping-btn" id="mapTipPingBtn" '
            + 'onclick="pingCamera(\''+ip+'\', \'mapTipPingResult\', \'mapTipPingBtn\'); return false;">'
            + '<i class="ti ti-radar-2"></i> Ping</button>'
            + '<span class="card-ping-result" id="mapTipPingResult"></span>'
            + '</div>';
    }

    tip.innerHTML = zoomBtnHtml + photoHtml
        + '<div class="map-tip-name">'+name+'</div>'
        + '<div class="map-tip-ip">'+ip+'</div>' + statusHtml + vipHtml + pingHtml;
    _mapTipScale = 1; tip.style.transform = "";   // новая карточка — обычный размер
    tip.style.display = "block";
    var wrap = document.getElementById("mapCanvasWrap");
    var rect = wrap.getBoundingClientRect();
    // не даём tooltip вылезти за правый/нижний край
    var tipW = 180, tipH = 160;
    var x = evt.clientX - rect.left + 22;
    var y = evt.clientY - rect.top + 22;
    if(x + tipW > rect.width) x = evt.clientX - rect.left - tipW - 22;
    if(y + tipH > rect.height) y = evt.clientY - rect.top - tipH - 22;
    tip.style.left = x + "px";
    tip.style.top = Math.max(4, y) + "px";
}
function mapTipHide(){
    // скрываем с небольшой задержкой; если мышь вернётся на камеру -
    // mapTip отменит таймер, и мерцания не будет
    if(_mapTipHideTimer) clearTimeout(_mapTipHideTimer);
    _mapTipHideTimer = setTimeout(function(){
        var tip = document.getElementById("mapTip");
        if(tip) tip.style.display = "none";
        _mapTipHideTimer = null;
    }, 260);   // запас, чтобы успеть перевести мышь с иконки камеры на карточку
}

// --- сенсорные помощники (мобильные) ---
function _touchXY(t, rect){
    return { x: t.clientX - rect.left, y: t.clientY - rect.top };
}
function mapTipHideNow(){
    // мгновенно скрыть всплывашку (тап по пустому месту)
    if(_mapTipHideTimer){ clearTimeout(_mapTipHideTimer); _mapTipHideTimer = null; }
    var tip = document.getElementById("mapTip");
    if(tip) tip.style.display = "none";
}
function _mapTipFromEl(el, clientX, clientY){
    // показать инфо по тапнутой камере/узлу — данные берём из data-* атрибутов группы
    if(!el) return;
    var name = el.getAttribute("data-name") || "";
    var ip = el.getAttribute("data-ip") || "";
    var status = el.getAttribute("data-status");   // "UP"/"DOWN" или null (сетевой узел)
    var photo = el.hasAttribute("data-photo") ? (el.getAttribute("data-photo") || "") : undefined;
    mapTip({ clientX: clientX, clientY: clientY }, name, ip, status, photo);
}

function computeMapSummary(nodes){
    var total=0, up=0, down=0, net=0;
    nodes.forEach(function(n){
        if(n.type==="network"){ net++; return; }
        if(n.type!=="camera") return;
        total++;
        if(n.status==="DOWN") down++; else up++;
    });
    return {total:total, up:up, down:down, net:net};
}

// мини-иконки для кнопок-фильтров — те же фигуры, что на карте (камера/свитч),
// чтобы легенда читалась как "вот это на карте — вот это тут"
function mapCamIconSmall(){
    return '<svg class="flt-ic" viewBox="0 0 18 13" width="15" height="11" aria-hidden="true">'
        + '<rect x="0" y="2" width="12" height="9" rx="1.5" fill="currentColor"/>'
        + '<path d="M12 4.5 L17 2 L17 11 L12 8.5 Z" fill="currentColor"/>'
        + '<circle cx="6" cy="6.5" r="2.2" fill="#0b1220" fill-opacity=".55"/>'
        + '</svg>';
}
function mapNetIconSmall(){
    return '<svg class="flt-ic" viewBox="0 0 18 10" width="15" height="10" aria-hidden="true">'
        + '<rect x="0" y="0" width="18" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/>'
        + '<circle cx="4" cy="7" r="1" fill="currentColor"/><circle cx="7" cy="7" r="1" fill="currentColor"/>'
        + '<circle cx="10" cy="7" r="1" fill="currentColor"/><circle cx="13" cy="7" r="1" fill="currentColor"/>'
        + '</svg>';
}

// палитра для зон подразделений (мягкие полупрозрачные тона)
var MAP_ZONE_COLORS = [
    "#3b82f6","#22c55e","#f59e0b","#a855f7","#ec4899",
    "#14b8a6","#ef4444","#6366f1","#84cc16","#f97316"
];
function mapZoneColor(idx){ return MAP_ZONE_COLORS[idx % MAP_ZONE_COLORS.length]; }

function buildZonesSvg(nodes){
    if(!mapState.showZones) return "";
    // группируем камеры по shop, рисуем bounding box вокруг каждой группы
    var groups = {};
    nodes.forEach(function(n){
        if(n.type!=="camera") return;
        // зоны считаем по тем же камерам, что реально видны на карте (по слоям)
        var down = (n.status === "DOWN");
        if(down && !mapState.showDown) return;
        if(!down && !mapState.showUp) return;
        var shop = n.shop;
        if(!shop) return; // только камеры с заданным подразделением
        if(!groups[shop]) groups[shop] = [];
        groups[shop].push(n);
    });
    var svg = "";
    var names = Object.keys(groups).sort();
    var pad = 26;
    names.forEach(function(shop, i){
        var pts = groups[shop];
        if(pts.length < 1) return;
        var minX=1e9,minY=1e9,maxX=-1e9,maxY=-1e9;
        pts.forEach(function(p){
            if(p.x<minX)minX=p.x; if(p.x>maxX)maxX=p.x;
            if(p.y<minY)minY=p.y; if(p.y>maxY)maxY=p.y;
        });
        var x = minX-pad, y = minY-pad;
        var w = (maxX-minX)+pad*2, h = (maxY-minY)+pad*2;
        var col = mapZoneColor(i);
        svg += '<g class="map-zone">'
            + '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="16" '
            + 'fill="'+col+'" fill-opacity="0.07" stroke="'+col+'" stroke-opacity="0.35" stroke-width="1.5" stroke-dasharray="6 4"/>'
            + '<text class="map-zone-label" x="'+(x+12)+'" y="'+(y+18)+'" fill="'+col+'">'+escapeMapText(shop)+'</text>'
            + '</g>';
    });
    return svg;
}

var _mapSearchTimer = null;
function mapSearchInput(val){
    mapState.searchQuery = (val||"").trim().toLowerCase();
    var clearBtn = document.getElementById("mapSearchClear");
    if(clearBtn) clearBtn.style.display = mapState.searchQuery ? "flex" : "none";
    // debounce - ждём паузу в наборе, не дёргаем поиск на каждую букву
    if(_mapSearchTimer) clearTimeout(_mapSearchTimer);
    _mapSearchTimer = setTimeout(doMapSearch, 260);
}

function doMapSearch(){
    // снять прошлую подсветку (без полного ре-рендера)
    clearMapHighlight();
    if(!mapState.searchQuery){
        mapState.highlightId = null;
        return;
    }
    // найти первую совпавшую камеру
    var found = null;
    (mapState.data.nodes||[]).forEach(function(n){
        if(found || n.type!=="camera") return;
        var name = (n.name||"").toLowerCase();
        var ip = (n.ip||"").toLowerCase();
        if(name.indexOf(mapState.searchQuery)!==-1 || ip.indexOf(mapState.searchQuery)!==-1){
            found = n;
        }
    });
    if(found){
        mapState.highlightId = found.id;
        centerOnNode(found);
        // подсветить только найденный элемент, без перерисовки всей карты
        var el = document.getElementById("mapnode-"+found.id);
        if(el){
            var cls = el.getAttribute("class") || "";
            if(cls.indexOf("highlight")===-1) el.setAttribute("class", cls + " highlight");
        }
    } else {
        mapState.highlightId = null;
    }
}

function clearMapHighlight(){
    if(mapState.highlightId == null) return;
    var prev = document.getElementById("mapnode-"+mapState.highlightId);
    if(prev){
        var cls = (prev.getAttribute("class")||"").replace(/\s*highlight/g,"");
        prev.setAttribute("class", cls);
    }
    mapState.highlightId = null;
}

function mapSearchClear(){
    clearMapHighlight();
    mapState.searchQuery = "";
    var inp = document.getElementById("mapSearchInput");
    if(inp) inp.value = "";
    var clearBtn = document.getElementById("mapSearchClear");
    if(clearBtn) clearBtn.style.display = "none";
}

function centerOnNode(n){
    // спозиционировать полотно так, чтобы камера оказалась в центре, с зумом
    var wrap = document.getElementById("mapCanvasWrap");
    if(!wrap) return;
    var w = wrap.clientWidth || 900;
    var h = wrap.clientHeight || 600;
    var targetScale = Math.max(mapState.scale, 0.7);
    mapState.scale = targetScale;
    mapState.tx = w/2 - n.x*targetScale;
    mapState.ty = h/2 - n.y*targetScale;
    applyMapTransform();
}

function mapShowAllLayers(){
    // «Все» — быстрый сброс фильтров: включить все слои сразу
    mapState.showUp = true;
    mapState.showDown = true;
    mapState.showNet = true;
    renderMap();
}

function mapToggleLayer(layer){
    // Переключатели слоёв: 'up' | 'down' | 'net'. Любые комбинации разрешены —
    // в т.ч. "только сеть" (обе камерные группы выключены).
    // Единственная защита: нельзя погасить ПОСЛЕДНИЙ оставшийся слой, иначе карта
    // станет пустой и будет непонятно, что произошло.
    var next = {
        up:  mapState.showUp,
        down:mapState.showDown,
        net: mapState.showNet
    };
    if(!(layer in next)) return;
    next[layer] = !next[layer];
    if(!next.up && !next.down && !next.net) return;   // всё погасили — не даём

    mapState.showUp   = next.up;
    mapState.showDown = next.down;
    mapState.showNet  = next.net;
    renderMap();
}

function mapToggleDownFilter(){
    // legacy (кнопка "только недоступные" убрана из тулбара — её роль взял слой "Недоступные")
    mapState.showOnlyDown = !mapState.showOnlyDown;
    renderMap();
}

function mapToggleZones(){
    mapState.showZones = !mapState.showZones;
    renderMap();
}

function escapeMapText(s){
    return String(s == null ? "" : s).replace(/'/g,"").replace(/"/g,"").replace(/</g,"").replace(/>/g,"");
}
