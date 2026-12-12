/* ============ CHARTS (ApexCharts) ============ */

let donutChart = null;
let trendChart = null;
let sparkCharts = {};

let lastDonutData = { up: 0, down: 0 };
let lastTrendPoints = [];

function cssVar(name){
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/* ---------- donut (общая доступность) ---------- */

function initDonut(){
    const el = document.querySelector("#donutChart");
    if(!el || typeof ApexCharts === "undefined") return;

    donutChart = new ApexCharts(el, {
        chart: { type: "donut", height: 200 },
        series: [0, 0],
        labels: ["Доступные", "Недоступные"],
        colors: [cssVar("--green"), cssVar("--red")],
        legend: { show: false },
        dataLabels: { enabled: false },
        stroke: { width: 0 },
        plotOptions: {
            pie: {
                donut: {
                    size: "70%",
                    labels: {
                        show: true,
                        value: {
                            fontSize: "26px",
                            fontWeight: 900,
                            color: cssVar("--text"),
                            offsetY: -4,
                            formatter: (val) => val
                        },
                        total: {
                            show: true,
                            label: "доступны сейчас",
                            color: cssVar("--muted"),
                            fontSize: "11px",
                            formatter: (w) => {
                                const total = w.globals.seriesTotals.reduce((a, b) => a + b, 0);
                                const up = w.globals.seriesTotals[0] || 0;
                                return total ? ((up / total) * 100).toFixed(1) + "%" : "0%";
                            }
                        }
                    }
                }
            }
        },
        tooltip: { enabled: true }
    });

    donutChart.render();
}

function updateDonutChart(up, down){
    lastDonutData = { up, down };
    if(!donutChart) return;
    donutChart.updateSeries([up, down]);
}

/* ---------- trend (доступность за период) ---------- */

function initTrendChart(){
    const el = document.querySelector("#trendChart");
    if(!el || typeof ApexCharts === "undefined") return;

    trendChart = new ApexCharts(el, {
        chart: {
            type: "area",
            height: 230,
            toolbar: { show: false },
            zoom: { enabled: false }
        },
        series: [{ name: "Доступность", data: [] }],
        xaxis: {
            categories: [],
            tickAmount: 12,
            labels: {
                rotate: -45,
                rotateAlways: false,
                hideOverlappingLabels: true,
                trim: false,
                style: { colors: cssVar("--muted"), fontSize: "10px" }
            },
            axisBorder: { show: false },
            axisTicks: { show: false }
        },
        yaxis: {
            min: 0,
            max: 100,
            tickAmount: 5,
            labels: {
                formatter: (v) => v.toFixed(0) + "%",
                style: { colors: cssVar("--muted"), fontSize: "10px" }
            }
        },
        colors: [cssVar("--blue")],
        fill: {
            type: "gradient",
            gradient: { shadeIntensity: 1, opacityFrom: 0.35, opacityTo: 0, stops: [0, 100] }
        },
        stroke: { curve: "smooth", width: 2.5 },
        markers: { size: 3, colors: [cssVar("--blue")], strokeWidth: 0 },
        dataLabels: { enabled: false },
        grid: { borderColor: cssVar("--border"), strokeDashArray: 0 },
        tooltip: {
            theme: "dark",
            style: { fontSize: "12px" },
            y: { formatter: (v) => v.toFixed(2) + "%" }
        }
    });

    trendChart.render();
}

function formatTrendLabel(dateStr){
    const d = new Date(dateStr);
    if(isNaN(d)) return dateStr;
    return d.getDate().toString().padStart(2, "0") + "." + (d.getMonth() + 1).toString().padStart(2, "0");
}

function updateTrendChart(points){
    lastTrendPoints = points || [];
    if(!trendChart) return;

    if(!points || points.length === 0){
        trendChart.updateOptions({ xaxis: { categories: [] } });
        trendChart.updateSeries([{ name: "Доступность", data: [] }]);
        return;
    }

    const values = points.map(p => Number(p.availability));

    // Прореживаем подписи: показываем текст даты только у каждой N-й точки,
    // чтобы при большом периоде (месяц/год) метки не сливались.
    const targetLabels = 9;
    const step = Math.max(1, Math.ceil(points.length / targetLabels));
    const categories = points.map((p, i) => {
        const isLast = i === points.length - 1;
        return (i % step === 0 || isLast) ? formatTrendLabel(p.date) : "";
    });

    trendChart.updateOptions({
        xaxis: {
            categories: categories,
            labels: {
                rotate: -45,
                rotateAlways: false,
                hideOverlappingLabels: false,
                trim: false,
                style: { colors: cssVar("--muted"), fontSize: "10px" }
            }
        },
        yaxis: { min: 0, max: 100, tickAmount: 5 }
    });
    trendChart.updateSeries([{ name: "Доступность", data: values }]);

    updateSparklines(points);
}

/* ---------- KPI sparklines ---------- */

function initSparkline(elId, color){
    const el = document.querySelector("#" + elId);
    if(!el || typeof ApexCharts === "undefined") return null;

    const chart = new ApexCharts(el, {
        chart: { type: "line", height: 26, sparkline: { enabled: true } },
        series: [{ data: [] }],
        colors: [color],
        stroke: { curve: "smooth", width: 2 },
        tooltip: { enabled: false }
    });

    chart.render();
    return chart;
}

function initSparklines(){
    /* KPI-sparklines отключены — заменены плосками-индикаторам (kpi-bar).
       если нужно вернуть линию — восстановить тело этой функции. */
}

function updateSparklines(points){
    if(!points || points.length === 0) return;

    const total = Number(document.getElementById("kpiTotal")?.textContent) || 0;

    const upSeries = points.map(p => Math.round((Number(p.availability) / 100) * total));
    const downSeries = points.map(p => Math.max(total - Math.round((Number(p.availability) / 100) * total), 0));

    if(sparkCharts.up) sparkCharts.up.updateSeries([{ data: upSeries }]);
    if(sparkCharts.down) sparkCharts.down.updateSeries([{ data: downSeries }]);
}

/* ---------- theme refresh hook ---------- */

window.refreshChartColors = function(){
    if(donutChart) donutChart.destroy();
    if(trendChart) trendChart.destroy();
    Object.values(sparkCharts).forEach(c => c && c.destroy());
    sparkCharts = {};

    initDonut();
    initTrendChart();
    initSparklines();

    updateDonutChart(lastDonutData.up, lastDonutData.down);
    updateTrendChart(lastTrendPoints);
};

function initCharts(){
    initDonut();
    initTrendChart();
    initSparklines();
}
