var startForm = document.getElementById('start-form');
var nameInput = document.getElementById('player-name');
var nameError = document.getElementById('name-error');

nameInput.value = getPlayer();

startForm.addEventListener('submit', function (event) {
    event.preventDefault();
    var name = nameInput.value.trim().replace(/\s+/g, ' ');

    if (name.length < 2) {
        nameError.textContent = 'Введите имя, состоящее хотя бы из двух символов.';
        nameInput.focus();
        return;
    }

    if (!setPlayer(name)) {
        nameError.textContent = 'Браузер не разрешил сохранить имя. Разрешите локальное хранилище для этого сайта.';
        return;
    }
    window.location.href = 'game.html';
});

nameInput.addEventListener('input', function () {
    nameError.textContent = '';
});
