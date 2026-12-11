var saveFailed = new URLSearchParams(window.location.search).get('save') === 'error';
var lastResult = saveFailed ? null : getLastResult();
var resultPanel = document.getElementById('last-result');
var emptyPanel = document.getElementById('empty-result');
var ratingBody = document.getElementById('rating-body');
var ratingEmpty = document.getElementById('rating-empty');
var results = getResults();

var reasonNames = {
    win: 'Все уровни пройдены',
    manual: 'Завершено игроком',
    time: 'Время вышло',
    failed: 'Уровень не пройден'
};

if (lastResult) {
    emptyPanel.style.display = 'none';
    document.getElementById('result-title').textContent = lastResult.reason === 'win' ? 'Победа!' : 'Игра завершена';
    document.getElementById('result-description').textContent = lastResult.name + ', ваш результат сохранён в общем рейтинге.';

    var stats = [
        ['Очки', lastResult.score],
        ['Пройдено уровней', lastResult.levelsCompleted + ' из 3'],
        ['Итог', reasonNames[lastResult.reason] || 'Игра завершена'],
        ['Дата', formatGameDate(lastResult.date)]
    ];

    stats.forEach(function (item) {
        var block = document.createElement('div');
        var label = document.createElement('span');
        var value = document.createElement('strong');
        label.textContent = item[0];
        value.textContent = item[1];
        block.appendChild(label);
        block.appendChild(value);
        document.getElementById('result-stats').appendChild(block);
    });
} else {
    resultPanel.style.display = 'none';
}

results.sort(function (a, b) {
    if (b.score !== a.score) {
        return b.score - a.score;
    }
    if (b.levelsCompleted !== a.levelsCompleted) {
        return b.levelsCompleted - a.levelsCompleted;
    }
    return new Date(a.date) - new Date(b.date);
});

results.forEach(function (result, index) {
    var row = document.createElement('tr');
    if (lastResult && result.id === lastResult.id) {
        row.className = 'rating-table__current';
    }
    var values = [index + 1, result.name, result.score, result.levelsCompleted + ' / 3', reasonNames[result.reason] || 'Завершено', formatGameDate(result.date)];
    values.forEach(function (value) {
        var cell = document.createElement('td');
        cell.textContent = value;
        row.appendChild(cell);
    });
    ratingBody.appendChild(row);
});

var saveStatus = document.getElementById('rating-save-status');
if (saveFailed) {
    saveStatus.textContent = 'Браузер не разрешил сохранить результат. Разрешите локальное хранилище и завершите игру ещё раз.';
    saveStatus.classList.add('rating-save-status--error');
} else if (results.length) {
    saveStatus.textContent = lastResult ? 'Последний результат сохранён. Всего игр: ' + results.length + '.' : 'Сохранено игр: ' + results.length + '.';
}

if (results.length) {
    ratingEmpty.style.display = 'none';
} else {
    document.getElementById('clear-rating').style.display = 'none';
}

document.getElementById('clear-rating').addEventListener('click', function () {
    if (!window.confirm('Удалить все сохранённые результаты?')) {
        return;
    }
    if (clearGameResults()) {
        window.location.reload();
    } else {
        document.getElementById('rating-save-status').textContent = 'Браузер не разрешил очистить рейтинг.';
    }
});

document.getElementById('play-again').addEventListener('click', function () {
    if (lastResult) {
        setPlayer(lastResult.name);
    }
});
