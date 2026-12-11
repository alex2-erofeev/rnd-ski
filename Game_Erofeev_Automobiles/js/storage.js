var AUTOMOBILES_RESULTS = 'automobiles_erofeev_game_results';
var AUTOMOBILES_PLAYER = 'automobiles_erofeev_game_player';
var AUTOMOBILES_LAST = 'automobiles_erofeev_game_last';

function readValue(key, fallback) {
    try {
        var value = localStorage.getItem(key);
        return value === null ? fallback : JSON.parse(value);
    } catch (error) {
        return fallback;
    }
}

function writeValue(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (error) {
        return false;
    }
}

function getPlayer() {
    var player = readValue(AUTOMOBILES_PLAYER, '');
    return typeof player === 'string' ? player : '';
}

function setPlayer(name) {
    return writeValue(AUTOMOBILES_PLAYER, name);
}

function getResults() {
    var results = readValue(AUTOMOBILES_RESULTS, []);
    return Array.isArray(results) ? results : [];
}

function getLastResult() {
    return readValue(AUTOMOBILES_LAST, null);
}

function saveGameResult(result) {
    var results = getResults();
    results.push(result);
    var resultsSaved = writeValue(AUTOMOBILES_RESULTS, results);
    var lastSaved = writeValue(AUTOMOBILES_LAST, result);
    return resultsSaved && lastSaved;
}

function clearGameResults() {
    try {
        localStorage.removeItem(AUTOMOBILES_RESULTS);
        localStorage.removeItem(AUTOMOBILES_LAST);
        return true;
    } catch (error) {
        return false;
    }
}

function formatGameDate(value) {
    var date = new Date(value);
    if (isNaN(date.getTime())) {
        return '—';
    }
    return date.toLocaleDateString('ru-RU') + ' ' + date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}
