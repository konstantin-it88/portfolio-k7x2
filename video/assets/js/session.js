// Перехват истёкшей сессии: любой 401 от api.php/camera.php уводит на форму входа.
// Подключается ПЕРВЫМ, чтобы обёртка встала до первого запроса модулей.
(function () {
    var orig = window.fetch;
    var going = false;
    window.fetch = function () {
        return orig.apply(this, arguments).then(function (res) {
            if (res && res.status === 401 && !going) {
                going = true;
                window.location.href = "../";
            }
            return res;
        });
    };
})();
