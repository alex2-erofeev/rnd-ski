(function () {
    'use strict';

    var player = getPlayer();
    if (!player) {
        window.location.replace('index.html');
        return;
    }

    var board = document.getElementById('game-board');
    var controls = document.getElementById('game-controls');
    var message = document.getElementById('game-message');
    var description = document.getElementById('level-description');
    var finishLevelButton = document.getElementById('finish-level');
    var finishGameButton = document.getElementById('finish-game');

    var state = {
        level: 1,
        round: 0,
        score: 0,
        time: 480,
        activeRound: false,
        finished: false,
        animation: 0,
        lastFrame: 0,
        roundElapsed: 0,
        keys: {},
        mouseGas: false,
        levelStats: null,
        statsByLevel: { 1: null, 2: null, 3: null },
        passedByLevel: { 1: false, 2: false, 3: false },
        route: null
    };

    var levelInfo = {
        1: {
            title: 'Гонка на двоих',
            goal: 'Выиграйте минимум 2 заезда из 3.',
            text: 'Красная машина: стрелки или W, A, D. Удерживайте W или стрелку вверх для ускорения. Синяя машина: двигайте мышь над правой дорогой и удерживайте левую кнопку.'
        },
        2: {
            title: 'Останови вовремя',
            goal: 'Точно остановите минимум 4 машины из 6.',
            text: 'Выберите скорость для каждой машины. Нажмите «Поехали», затем остановите машину на финише двойным кликом или кнопкой «Стоп». Допустимая ошибка — около одной секунды.'
        },
        3: {
            title: 'По маякам',
            goal: 'Точно пройдите 6 маяков из 9 и финишируйте минимум в 2 заездах.',
            text: 'Зажмите красную машину и ведите её по новому маршруту в каждом заезде. Зелёная машина показывает темп. Небольшой съезд штрафуется, сильный уход от трассы завершает заезд аварией.'
        }
    };

    function makeElement(tag, className, text) {
        var element = document.createElement(tag);
        if (className) {
            element.className = className;
        }
        if (text !== undefined) {
            element.textContent = text;
        }
        return element;
    }

    function makeCar(color, extraClass) {
        var car = makeElement('div', 'car car--' + color + (extraClass ? ' ' + extraClass : ''));
        car.appendChild(makeElement('span'));
        return car;
    }

    function randomInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    function shuffle(items) {
        for (var i = items.length - 1; i > 0; i--) {
            var j = randomInt(0, i);
            var temp = items[i];
            items[i] = items[j];
            items[j] = temp;
        }
        return items;
    }

    function multiplier() {
        return state.level === 1 ? 1 : state.level === 2 ? 1.5 : 2;
    }

    function updateHud() {
        document.getElementById('hud-player').textContent = player;
        document.getElementById('hud-level').textContent = state.level + ' / 3';
        document.getElementById('hud-round').textContent = state.round ? state.round + ' / 3' : '—';
        document.getElementById('hud-score').textContent = state.score;
        var minutes = Math.floor(state.time / 60);
        var seconds = state.time % 60;
        document.getElementById('hud-time').textContent = String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
    }

    function changeScore(amount) {
        state.score = Math.max(0, state.score + Math.round(amount));
        updateHud();
    }

    function setMessage(text, type) {
        message.textContent = text || '';
        message.className = 'game-message' + (type ? ' game-message--' + type : '');
    }

    function setControls(buttons) {
        controls.innerHTML = '';
        buttons.forEach(function (item) {
            var button = makeElement('button', 'game-button' + (item.light ? ' game-button--light' : ''), item.text);
            button.type = 'button';
            if (item.id) {
                button.id = item.id;
            }
            button.addEventListener('click', item.action);
            controls.appendChild(button);
        });
    }

    function updateLevelTabs() {
        document.querySelectorAll('.level-tab').forEach(function (tab) {
            var level = Number(tab.dataset.level);
            tab.classList.toggle('is-active', level === state.level);
            tab.classList.toggle('is-passed', state.passedByLevel[level]);
            var status = document.getElementById('level-status-' + level);
            if (state.passedByLevel[level]) {
                status.textContent = 'Пройден';
            } else if (state.statsByLevel[level]) {
                status.textContent = 'Есть результат';
            } else {
                status.textContent = 'Не начат';
            }
        });
    }

    function setLevelText() {
        document.getElementById('level-kicker').textContent = 'Уровень ' + state.level;
        document.getElementById('level-title').textContent = levelInfo[state.level].title;
        description.innerHTML = '';
        description.appendChild(makeElement('p', '', levelInfo[state.level].text));
        description.appendChild(makeElement('p', '', 'Условие: ' + levelInfo[state.level].goal));
        updateLevelTabs();
        updateHud();
    }

    function cleanupRound() {
        state.activeRound = false;
        state.keys = {};
        state.mouseGas = false;
        state.route = null;
        if (state.animation) {
            cancelAnimationFrame(state.animation);
            state.animation = 0;
        }
    }

    function showIntro() {
        cleanupRound();
        state.round = 0;
        state.levelStats = state.statsByLevel[state.level];
        setLevelText();
        finishLevelButton.disabled = true;
        setMessage('', '');
        setControls([{ text: state.levelStats ? 'Пройти уровень заново' : 'Начать уровень', action: startLevel }]);
        board.innerHTML = '';
        var intro = makeElement('div', 'level-intro');
        intro.appendChild(makeElement('div', 'level-intro__icon', state.level));
        intro.appendChild(makeElement('h2', '', levelInfo[state.level].title));
        intro.appendChild(makeElement('p', '', levelInfo[state.level].text));
        intro.appendChild(makeElement('p', 'level-intro__goal', levelInfo[state.level].goal));
        if (state.levelStats) {
            intro.appendChild(makeElement('p', 'level-intro__saved', levelResultText()));
        }
        board.appendChild(intro);
    }

    function switchLevel(level) {
        if (level === state.level) {
            return;
        }
        state.level = level;
        showIntro();
    }

    function startLevel() {
        state.round = 0;
        if (state.level === 1) {
            state.levelStats = { wins: 0 };
        } else if (state.level === 2) {
            state.levelStats = { successes: 0 };
        } else {
            state.levelStats = { beacons: 0, finishes: 0 };
        }
        state.statsByLevel[state.level] = state.levelStats;
        updateLevelTabs();
        finishLevelButton.disabled = false;
        nextRound();
    }

    function nextRound() {
        cleanupRound();
        if (state.round >= 3) {
            finishLevel();
            return;
        }
        state.round++;
        state.roundElapsed = 0;
        setMessage('', '');
        setControls([]);
        updateHud();
        if (state.level === 1) {
            startDuelRound();
        } else if (state.level === 2) {
            startTimingRound();
        } else {
            startRouteRound();
        }
    }

    function endRound(text, type) {
        cleanupRound();
        setMessage(text, type || 'info');
        if (state.round < 3) {
            setControls([{ text: 'Следующий заезд', action: nextRound }]);
        } else {
            setControls([{ text: 'Результаты уровня', action: finishLevel }]);
        }
    }

    function levelPassed() {
        if (state.level === 1) {
            return state.levelStats.wins >= 2;
        }
        if (state.level === 2) {
            return state.levelStats.successes >= 4;
        }
        return state.levelStats.beacons >= 6 && state.levelStats.finishes >= 2;
    }

    function levelResultText() {
        if (state.level === 1) {
            return 'Побед в заездах: ' + state.levelStats.wins + ' из 3.';
        }
        if (state.level === 2) {
            return 'Точных остановок: ' + state.levelStats.successes + ' из 6.';
        }
        return 'Точных маяков: ' + state.levelStats.beacons + ' из 9, финишей: ' + state.levelStats.finishes + ' из 3.';
    }

    function allLevelsPassed() {
        return state.passedByLevel[1] && state.passedByLevel[2] && state.passedByLevel[3];
    }

    function completedLevels() {
        return Number(state.passedByLevel[1]) + Number(state.passedByLevel[2]) + Number(state.passedByLevel[3]);
    }

    function finishLevel() {
        if (!state.levelStats) {
            return;
        }
        cleanupRound();
        var passed = levelPassed();
        state.passedByLevel[state.level] = passed;
        state.statsByLevel[state.level] = state.levelStats;
        updateLevelTabs();
        if (passed) {
            setMessage('Уровень пройден! ' + levelResultText(), 'success');
        } else {
            setMessage('Условие не выполнено. ' + levelResultText() + ' Можно повторить уровень или открыть другой.', 'error');
        }
        var buttons = [{ text: 'Повторить уровень', action: startLevel }];
        if (state.level < 3) {
            buttons.push({ text: 'Перейти на уровень ' + (state.level + 1), light: true, action: function () {
                switchLevel(state.level + 1);
            } });
        } else {
            buttons.push({ text: 'Увидеть итог игры', light: true, action: function () {
                finishGame(allLevelsPassed() ? 'win' : 'manual');
            } });
        }
        setControls(buttons);
    }

    function finishGame(reason) {
        if (state.finished) {
            return;
        }
        state.finished = true;
        cleanupRound();
        clearInterval(gameTimer);
        var result = {
            id: Date.now(),
            name: player,
            score: state.score,
            level: state.level,
            levelsCompleted: completedLevels(),
            reason: reason,
            date: new Date().toISOString()
        };
        var saved = saveGameResult(result);
        window.location.href = saved ? 'rating.html' : 'rating.html?save=error';
    }

    function bezierPoint(segment, t) {
        var k = 1 - t;
        return {
            x: k * k * k * segment[0].x + 3 * k * k * t * segment[1].x + 3 * k * t * t * segment[2].x + t * t * t * segment[3].x,
            y: k * k * k * segment[0].y + 3 * k * k * t * segment[1].y + 3 * k * t * t * segment[2].y + t * t * t * segment[3].y
        };
    }

    function buildBezierPath(segments) {
        var path = { points: [], lengths: [], totalLength: 0 };
        segments.forEach(function (segment) {
            for (var i = 0; i <= 50; i++) {
                if (path.points.length && i === 0) {
                    continue;
                }
                var point = bezierPoint(segment, i / 50);
                if (path.points.length) {
                    var previous = path.points[path.points.length - 1];
                    path.totalLength += Math.hypot(point.x - previous.x, point.y - previous.y);
                }
                path.points.push(point);
                path.lengths.push(path.totalLength);
            }
        });
        return path;
    }

    function pathPosition(path, progress) {
        var distance = Math.max(0, Math.min(1, progress)) * path.totalLength;
        var index = 1;
        while (index < path.lengths.length - 1 && path.lengths[index] < distance) {
            index++;
        }
        var first = path.points[index - 1];
        var second = path.points[index];
        var part = (distance - path.lengths[index - 1]) / Math.max(0.001, path.lengths[index] - path.lengths[index - 1]);
        return {
            x: first.x + (second.x - first.x) * part,
            y: first.y + (second.y - first.y) * part,
            angle: Math.atan2(second.y - first.y, second.x - first.x)
        };
    }

    function nearestPathPosition(path, x, y) {
        var nearest = { distance: Infinity, progress: 0 };
        path.points.forEach(function (point, index) {
            var distance = Math.hypot(point.x - x, point.y - y);
            if (distance < nearest.distance) {
                nearest.distance = distance;
                nearest.progress = path.lengths[index] / path.totalLength;
            }
        });
        return nearest;
    }

    function makePathCanvas(container) {
        var canvas = makeElement('canvas', 'path-canvas');
        canvas.width = container.clientWidth;
        canvas.height = container.clientHeight;
        container.appendChild(canvas);
        return canvas;
    }

    function drawBezierRoad(context, path, width) {
        context.lineCap = 'round';
        context.lineJoin = 'round';
        context.beginPath();
        context.moveTo(path.points[0].x, path.points[0].y);
        path.points.slice(1).forEach(function (point) { context.lineTo(point.x, point.y); });
        context.strokeStyle = '#edf1ec';
        context.lineWidth = width + 6;
        context.setLineDash([]);
        context.stroke();
        context.strokeStyle = '#596168';
        context.lineWidth = width;
        context.stroke();
        context.strokeStyle = 'rgba(255, 255, 255, 0.6)';
        context.lineWidth = 2;
        context.setLineDash([13, 14]);
        context.stroke();
        context.setLineDash([]);
    }

    function drawPathFinish(context, path, width) {
        var end = pathPosition(path, 1);
        context.save();
        context.translate(end.x, end.y);
        context.rotate(end.angle);
        for (var i = -Math.floor(width / 20); i < Math.floor(width / 20); i++) {
            context.fillStyle = i % 2 ? '#ffffff' : '#222222';
            context.fillRect(-5, i * 10, 10, 10);
        }
        context.restore();
    }

    function makeVerticalPath(width, length) {
        var segments = [];
        var start = { x: width / 2, y: 0 };
        for (var i = 0; i < 4; i++) {
            var end = {
                x: i === 3 ? width / 2 : randomInt(Math.round(width * 0.25), Math.round(width * 0.75)),
                y: -length * (i + 1) / 4
            };
            segments.push([
                start,
                { x: randomInt(Math.round(width * 0.15), Math.round(width * 0.85)), y: start.y - length / 12 },
                { x: randomInt(Math.round(width * 0.15), Math.round(width * 0.85)), y: start.y - length / 6 },
                end
            ]);
            start = end;
        }
        return buildBezierPath(segments);
    }

    function makeHorizontalPath(width, height) {
        var start = { x: 28, y: height / 2 };
        var middle = { x: width / 2, y: randomInt(28, Math.max(29, height - 28)) };
        var end = { x: width - 38, y: height / 2 };
        return buildBezierPath([
            [start, { x: width * 0.2, y: randomInt(20, height - 20) }, { x: width * 0.34, y: randomInt(20, height - 20) }, middle],
            [middle, { x: width * 0.66, y: randomInt(20, height - 20) }, { x: width * 0.8, y: randomInt(20, height - 20) }, end]
        ]);
    }

    function makeClosedPath(width, height) {
        var points = [];
        var count = 7;
        var radiusX = randomInt(Math.round(width * 0.29), Math.round(width * 0.36));
        var radiusY = randomInt(Math.round(height * 0.29), Math.round(height * 0.36));
        for (var i = 0; i < count; i++) {
            var angle = -Math.PI / 2 + i * Math.PI * 2 / count + (Math.random() - 0.5) * 0.12;
            var scale = 0.88 + Math.random() * 0.22;
            points.push({
                x: width / 2 + Math.cos(angle) * radiusX * scale,
                y: height / 2 + Math.sin(angle) * radiusY * scale
            });
        }
        var segments = [];
        for (var j = 0; j < count; j++) {
            var previous = points[(j + count - 1) % count];
            var start = points[j];
            var end = points[(j + 1) % count];
            var next = points[(j + 2) % count];
            segments.push([
                start,
                { x: start.x + (end.x - previous.x) / 6, y: start.y + (end.y - previous.y) / 6 },
                { x: end.x - (next.x - start.x) / 6, y: end.y - (next.y - start.y) / 6 },
                end
            ]);
        }
        return buildBezierPath(segments);
    }

    function createDuelRacer(color, name, help) {
        var track = makeElement('div', 'duel-track');
        board.appendChild(track);
        var canvas = makePathCanvas(track);
        track.appendChild(makeElement('div', 'duel-track__name', name));
        var car = makeCar(color, 'duel-car');
        car.dataset.lane = '1';
        track.appendChild(car);
        track.appendChild(makeElement('div', 'duel-player-help', help));
        var racer = {
            track: track,
            canvas: canvas,
            context: canvas.getContext('2d'),
            car: car,
            path: makeVerticalPath(canvas.width, randomInt(1000, 1180)),
            progress: 0,
            lane: 1,
            obstacles: [],
            gas: false,
            slowUntil: 0,
            hits: 0
        };
        track.addEventListener('duel-lane-change', function (event) {
            racer.lane = event.detail;
            racer.car.dataset.lane = racer.lane;
        });
        return racer;
    }

    function addDuelObstacles(racer) {
        var count = 7 + state.round;
        for (var i = 0; i < count; i++) {
            var obstacle = makeElement('div', 'duel-obstacle');
            racer.track.appendChild(obstacle);
            racer.obstacles.push({
                element: obstacle,
                distance: (i + 1) * racer.path.totalLength / (count + 1) + randomInt(-15, 15),
                lane: randomInt(0, 2),
                hit: false
            });
        }
    }

    function startDuelRound() {
        board.innerHTML = '';
        var duelBoard = makeElement('div', 'duel-board');
        board.appendChild(duelBoard);
        var mainBoard = board;
        board = duelBoard;
        var first = createDuelRacer('red', player + ' · клавиатура', 'A / D или ← / → · газ W или ↑');
        var second = createDuelRacer('blue', 'Игрок 2 · мышь', 'Движение мыши · газ — левая кнопка');
        board = mainBoard;
        var racers = [first, second];
        racers.forEach(addDuelObstacles);

        second.track.addEventListener('mousemove', function (event) {
            if (!state.activeRound) {
                return;
            }
            var rect = second.track.getBoundingClientRect();
            var laneWidth = rect.width / 3;
            second.lane = Math.max(0, Math.min(2, Math.floor((event.clientX - rect.left) / laneWidth)));
        });
        second.track.addEventListener('mousedown', function (event) {
            if (event.button === 0) {
                state.mouseGas = true;
                event.preventDefault();
            }
        });
        second.track.addEventListener('mouseleave', function () {
            state.mouseGas = false;
        });
        second.track.addEventListener('contextmenu', function (event) {
            event.preventDefault();
        });

        state.activeRound = true;
        state.lastFrame = performance.now();
        setMessage('Заезд ' + state.round + ': объезжайте препятствия на извилистой трассе и финишируйте первым!', 'info');

        function render(racer) {
            var height = racer.canvas.height;
            var carTop = height - 58;
            var current = pathPosition(racer.path, racer.progress / racer.path.totalLength);
            var normalX = -Math.sin(current.angle);
            var offset = (racer.lane - 1) * 36;
            racer.context.clearRect(0, 0, racer.canvas.width, height);
            racer.context.save();
            racer.context.translate(0, carTop - current.y);
            drawBezierRoad(racer.context, racer.path, 122);
            drawPathFinish(racer.context, racer.path, 122);
            racer.context.restore();
            racer.car.style.left = (current.x + normalX * offset - 20) + 'px';
            racer.car.style.top = (carTop - 33) + 'px';
            racer.car.style.transform = 'rotate(' + (current.angle + Math.PI / 2) + 'rad)';
            racer.obstacles.forEach(function (obstacle) {
                var point = pathPosition(racer.path, obstacle.distance / racer.path.totalLength);
                var top = point.y + carTop - current.y;
                var obstacleOffset = (obstacle.lane - 1) * 36;
                obstacle.element.style.left = (point.x - Math.sin(point.angle) * obstacleOffset - 21) + 'px';
                obstacle.element.style.top = (top - 14) + 'px';
                obstacle.element.style.transform = 'rotate(' + (point.angle + Math.PI / 2) + 'rad)';
                obstacle.element.style.display = top < -50 || top > height + 30 ? 'none' : 'block';
            });
        }

        function hitObstacle(racer, obstacle) {
            obstacle.hit = true;
            racer.hits++;
            racer.progress = Math.max(0, racer.progress - 35);
            racer.slowUntil = performance.now() + 850;
            racer.car.classList.add('duel-car--hit');
            setTimeout(function () { racer.car.classList.remove('duel-car--hit'); }, 500);
            if (racer === first) {
                changeScore(-15);
                setMessage('Столкновение! Штраф 15 очков.', 'error');
            }
        }

        function complete(winner) {
            if (!state.activeRound) {
                return;
            }
            if (winner) {
                winner.car.classList.add('car--finish');
            }
            if (winner === first) {
                state.levelStats.wins++;
                changeScore(100 * multiplier());
                endRound('Вы выиграли заезд! Начислено 100 очков.', 'success');
            } else if (winner === second) {
                endRound('Этот заезд выиграл второй игрок.', 'error');
            } else {
                endRound('Ничья: машины не добрались до финиша.', 'error');
            }
        }

        function frame(now) {
            if (!state.activeRound) {
                return;
            }
            var delta = Math.min((now - state.lastFrame) / 1000, 0.05);
            state.lastFrame = now;
            state.roundElapsed += delta;
            first.gas = state.keys.ArrowUp || state.keys.KeyW;
            second.gas = state.mouseGas;

            racers.forEach(function (racer) {
                var speed = (racer.gas ? 105 : 58) + state.round * 5;
                if (now < racer.slowUntil) {
                    speed *= 0.35;
                }
                racer.progress += speed * delta;
                racer.obstacles.forEach(function (obstacle) {
                    if (!obstacle.hit && obstacle.lane === racer.lane && Math.abs(obstacle.distance - racer.progress) < 25) {
                        hitObstacle(racer, obstacle);
                    }
                });
                render(racer);
            });

            if (first.progress >= first.path.totalLength || second.progress >= second.path.totalLength) {
                complete(first.progress >= first.path.totalLength ? first : second);
                return;
            }
            if (state.roundElapsed >= 28) {
                if (Math.abs(first.progress - second.progress) < 10) {
                    complete(null);
                } else {
                    complete(first.progress > second.progress ? first : second);
                }
                return;
            }
            state.animation = requestAnimationFrame(frame);
        }

        racers.forEach(render);
        state.animation = requestAnimationFrame(frame);
    }

    function createTimingCar(index) {
        var correctSpeed = randomInt(55, 80);
        var target = randomInt(7, 10);
        var distance = correctSpeed * target;
        var row = makeElement('div', 'timing-row');
        var top = makeElement('div', 'timing-row__top');
        var text = makeElement('div');
        text.appendChild(makeElement('div', 'timing-row__title', 'Машина ' + (index + 1)));
        text.appendChild(makeElement('div', 'timing-row__task', 'Длина: ' + distance + ' м · назначенное время: ' + target + ' c'));
        top.appendChild(text);
        var options = makeElement('div', 'speed-options');
        options.appendChild(makeElement('span', '', 'Скорость:'));
        var car = {
            row: row,
            correctSpeed: correctSpeed,
            target: target,
            distance: distance,
            speed: 0,
            progress: 0,
            stopped: false,
            success: false
        };
        var speeds = shuffle([correctSpeed - 15, correctSpeed, correctSpeed + 15]);
        car.speedButtons = [];
        speeds.forEach(function (speed) {
            var button = makeElement('button', 'speed-option', speed + ' м/с');
            button.type = 'button';
            button.addEventListener('click', function () {
                if (state.activeRound || car.stopped) {
                    return;
                }
                car.speed = speed;
                car.speedButtons.forEach(function (item) { item.classList.remove('is-selected'); });
                button.classList.add('is-selected');
                car.status.textContent = 'Выбрана скорость ' + speed + ' м/с';
                setMessage('', '');
            });
            car.speedButtons.push(button);
            options.appendChild(button);
        });
        top.appendChild(options);
        row.appendChild(top);

        var road = makeElement('div', 'timing-road');
        row.appendChild(road);
        board.appendChild(row);
        var canvas = makePathCanvas(road);
        var context = canvas.getContext('2d');
        car.path = makeHorizontalPath(canvas.width, canvas.height);
        drawBezierRoad(context, car.path, 50);
        drawPathFinish(context, car.path, 50);
        var carElement = makeCar(index === 0 ? 'red' : 'blue', 'timing-car');
        road.appendChild(carElement);

        var bottom = makeElement('div', 'timing-row__bottom');
        car.status = makeElement('div', 'timing-status', 'Выберите скорость');
        var stop = makeElement('button', 'game-button game-button--small game-button--danger', 'Стоп');
        stop.type = 'button';
        stop.disabled = true;
        stop.addEventListener('click', function () { stopTimingCar(car); });
        bottom.appendChild(car.status);
        bottom.appendChild(stop);
        row.appendChild(bottom);
        board.appendChild(row);

        car.road = road;
        car.element = carElement;
        car.stopButton = stop;
        carElement.addEventListener('dblclick', function () { stopTimingCar(car); });
        renderTimingCar(car);
        return car;
    }

    function renderTimingCar(car) {
        var point = pathPosition(car.path, car.progress);
        car.element.style.left = (point.x - 28) + 'px';
        car.element.style.top = (point.y - 16) + 'px';
        car.element.style.transform = 'rotate(' + point.angle + 'rad)';
    }

    function stopTimingCar(car, automatic) {
        if (!state.activeRound || car.stopped) {
            return;
        }
        car.stopped = true;
        car.stopButton.disabled = true;
        car.speedButtons.forEach(function (button) { button.disabled = true; });
        var timeError = Math.abs(state.roundElapsed - car.target);
        var positionError = Math.abs(car.progress - 1);
        car.success = !automatic && car.progress >= 0.88 && car.progress <= 1.03 && timeError <= 1.1;
        if (car.success) {
            var points = Math.max(40, 150 - Math.round((timeError + positionError * car.target) * 40));
            car.element.classList.add('car--finish');
            state.levelStats.successes++;
            changeScore(points * multiplier());
            car.status.textContent = 'Точно! Ошибка ' + timeError.toFixed(1) + ' c · +' + Math.round(points * multiplier()) + ' очков';
            car.status.className = 'timing-status timing-status--good';
        } else {
            changeScore(-20);
            car.status.textContent = automatic ? 'Финиш проехали без остановки · −20 очков' : 'Остановка неточная · −20 очков';
            car.status.className = 'timing-status timing-status--bad';
        }
        car.element.style.opacity = '0.75';
    }

    function startTimingRound() {
        board.innerHTML = '';
        var timingBoard = makeElement('div', 'timing-board');
        board.appendChild(timingBoard);
        var mainBoard = board;
        board = timingBoard;
        var cars = [createTimingCar(0), createTimingCar(1)];
        board = mainBoard;
        var total = makeElement('div', 'timing-total', 'Рассчитайте скорость: длина ÷ время. Затем нажмите «Поехали».');
        timingBoard.appendChild(total);
        setMessage('Заезд ' + state.round + ': сначала выберите скорость обеих машин.', 'info');
        setControls([{ text: 'Поехали', action: start }]);

        function start() {
            if (!cars[0].speed || !cars[1].speed) {
                setMessage('Скорость должна быть выбрана для обеих машин.', 'error');
                return;
            }
            cars.forEach(function (car) {
                car.stopButton.disabled = false;
                car.speedButtons.forEach(function (button) { button.disabled = true; });
                car.status.textContent = 'Машина едет';
                car.status.className = 'timing-status';
                renderTimingCar(car);
            });
            setControls([]);
            setMessage('Остановите каждую машину на финише в её назначенное время.', 'info');
            state.activeRound = true;
            state.roundElapsed = 0;
            state.lastFrame = performance.now();
            state.animation = requestAnimationFrame(frame);
        }

        function checkEnd() {
            if (cars.every(function (car) { return car.stopped; })) {
                var successCount = cars.filter(function (car) { return car.success; }).length;
                total.textContent = 'В этом заезде точных остановок: ' + successCount + ' из 2.';
                endRound('Заезд завершён. Точных остановок: ' + successCount + ' из 2.', successCount ? 'success' : 'error');
                return true;
            }
            return false;
        }

        function frame(now) {
            if (!state.activeRound) {
                return;
            }
            var delta = Math.min((now - state.lastFrame) / 1000, 0.05);
            state.lastFrame = now;
            state.roundElapsed += delta;
            var maxTarget = Math.max(cars[0].target, cars[1].target);
            cars.forEach(function (car) {
                if (!car.stopped) {
                    car.progress += (car.speed / car.distance) * delta;
                    if (car.progress >= 1) {
                        car.progress = 1;
                        renderTimingCar(car);
                        stopTimingCar(car, true);
                    } else if (state.roundElapsed >= maxTarget + 4) {
                        stopTimingCar(car, true);
                    }
                    car.status.textContent = car.stopped ? car.status.textContent : 'В пути: ' + state.roundElapsed.toFixed(1) + ' c';
                    renderTimingCar(car);
                }
            });
            if (checkEnd()) {
                return;
            }
            state.animation = requestAnimationFrame(frame);
        }
    }

    function positionRouteCar(car, route, progress) {
        var point = pathPosition(route.path, progress);
        car.style.left = point.x + 'px';
        car.style.top = point.y + 'px';
        car.style.transform = 'translate(-50%, -50%) rotate(' + (point.angle + Math.PI / 2) + 'rad)';
    }

    function startRouteRound() {
        board.innerHTML = '';
        var routeBoard = makeElement('div', 'route-board');
        board.appendChild(routeBoard);
        var canvas = makePathCanvas(routeBoard);
        var context = canvas.getContext('2d');
        var route = {
            board: routeBoard,
            path: makeClosedPath(canvas.width, canvas.height),
            progress: 0,
            guideProgress: 0,
            dragging: false,
            finalTime: randomInt(17, 20) - (state.round - 1) * 0.5,
            lastPenalty: -2,
            exact: 0,
            beacons: []
        };
        state.route = route;
        drawBezierRoad(context, route.path, 52);
        drawPathFinish(context, route.path, 52);

        route.playerCar = makeCar('red', 'route-car');
        route.guideCar = makeCar('green', 'route-guide');
        routeBoard.appendChild(route.guideCar);
        routeBoard.appendChild(route.playerCar);
        route.info = makeElement('div', 'route-info');
        routeBoard.appendChild(route.info);
        routeBoard.appendChild(makeElement('div', 'route-help', 'Зажмите красную машину и ведите её по дороге'));

        for (var i = 0; i < 3; i++) {
            var position = (i + 0.25 + Math.random() * 0.5) / 3;
            var target = route.finalTime * position;
            var beaconElement = makeElement('div', 'route-beacon', i + 1);
            var point = pathPosition(route.path, position);
            beaconElement.style.left = point.x + 'px';
            beaconElement.style.top = point.y + 'px';
            beaconElement.appendChild(makeElement('small', '', target.toFixed(1) + ' c'));
            routeBoard.appendChild(beaconElement);
            route.beacons.push({ position: position, target: target, passed: false, element: beaconElement });
        }

        positionRouteCar(route.playerCar, route, 0);
        positionRouteCar(route.guideCar, route, 0);
        state.activeRound = true;
        state.roundElapsed = 0;
        state.lastFrame = performance.now();
        setMessage('Заезд ' + state.round + ': новый маршрут и новые маяки. Проходите их в указанное время.', 'info');

        route.playerCar.addEventListener('mousedown', function (event) {
            if (event.button === 0 && state.activeRound) {
                route.dragging = true;
                event.preventDefault();
            }
        });
        routeBoard.addEventListener('mouseup', function () {
            route.dragging = false;
        });
        routeBoard.addEventListener('mouseleave', function () {
            route.dragging = false;
            routeBoard.classList.remove('route-board--offroad');
        });
        routeBoard.addEventListener('mousemove', function (event) {
            if (!route.dragging || !state.activeRound) {
                return;
            }
            var rect = routeBoard.getBoundingClientRect();
            var x = event.clientX - rect.left;
            var y = event.clientY - rect.top;
            var nearest = nearestPathPosition(route.path, x, y);
            if (nearest.distance > 70) {
                crashRoute(route, x, y);
                return;
            }
            if (nearest.distance > 32) {
                routeBoard.classList.add('route-board--offroad');
                if (state.roundElapsed - route.lastPenalty > 0.8) {
                    route.lastPenalty = state.roundElapsed;
                    changeScore(-5);
                    setMessage('Машина на обочине. Штраф 5 очков. Дальше от трассы — авария!', 'error');
                }
                return;
            }
            routeBoard.classList.remove('route-board--offroad');
            var next = nearest.progress;
            var current = route.progress % 1;
            var delta = next - current;
            if (delta > 0.5) {
                delta -= 1;
            } else if (delta < -0.5) {
                delta += 1;
            }
            if (delta < -0.06 || delta > 0.12) {
                return;
            }
            var previous = route.progress;
            route.progress = Math.max(0, Math.min(1, route.progress + delta));
            route.beacons.forEach(function (beacon) {
                if (!beacon.passed && previous < beacon.position && route.progress >= beacon.position) {
                    passBeacon(beacon);
                }
            });
            positionRouteCar(route.playerCar, route, route.progress);
        });

        function crashRoute(currentRoute, x, y) {
            if (!state.activeRound || state.route !== currentRoute) {
                return;
            }
            state.activeRound = false;
            currentRoute.dragging = false;
            cancelAnimationFrame(state.animation);
            changeScore(-30);
            currentRoute.playerCar.style.left = x + 'px';
            currentRoute.playerCar.style.top = y + 'px';
            currentRoute.playerCar.classList.add('route-car--crash');
            currentRoute.board.classList.add('route-board--offroad');
            setMessage('Авария! Машина слишком далеко ушла от трассы. Штраф 30 очков.', 'error');
            setTimeout(function () {
                if (state.route === currentRoute) {
                    endRound('Заезд провален из-за аварии. Точных маяков: ' + currentRoute.exact + ' из 3.', 'error');
                }
            }, 1100);
        }

        function passBeacon(beacon) {
            beacon.passed = true;
            var error = Math.abs(state.roundElapsed - beacon.target);
            if (error <= 1.25) {
                route.exact++;
                state.levelStats.beacons++;
                changeScore(50 * multiplier());
                beacon.element.classList.add('route-beacon--good');
                setMessage('Маяк пройден точно! Ошибка ' + error.toFixed(1) + ' c.', 'success');
            } else {
                changeScore(-10);
                beacon.element.classList.add('route-beacon--bad');
                setMessage('Маяк пройден с ошибкой ' + error.toFixed(1) + ' c. Штраф 10 очков.', 'error');
            }
        }

        function frame(now) {
            if (!state.activeRound || state.route !== route) {
                return;
            }
            var delta = Math.min((now - state.lastFrame) / 1000, 0.05);
            state.lastFrame = now;
            state.roundElapsed += delta;
            route.guideProgress = Math.min(1, state.roundElapsed / route.finalTime);
            positionRouteCar(route.guideCar, route, route.guideProgress);
            route.info.innerHTML = '';
            route.info.appendChild(makeElement('strong', '', 'Время: ' + state.roundElapsed.toFixed(1) + ' / ' + route.finalTime.toFixed(1) + ' c'));
            route.info.appendChild(makeElement('span', '', 'Точных маяков в заезде: ' + route.exact + ' / 3'));
            if (route.progress >= 1) {
                route.playerCar.classList.add('car--finish');
                state.levelStats.finishes++;
                changeScore(100 * multiplier());
                endRound('Маршрут завершён! Точных маяков: ' + route.exact + ' из 3. За финиш начислено 200 очков.', 'success');
                return;
            }
            if (state.roundElapsed >= route.finalTime + 5) {
                route.beacons.forEach(function (beacon) {
                    if (!beacon.passed) {
                        beacon.passed = true;
                        beacon.element.classList.add('route-beacon--bad');
                    }
                });
                endRound('Время заезда вышло. Точных маяков: ' + route.exact + ' из 3.', 'error');
                return;
            }
            state.animation = requestAnimationFrame(frame);
        }

        state.animation = requestAnimationFrame(frame);
    }

    document.addEventListener('keydown', function (event) {
        if (state.level !== 1 || !state.activeRound) {
            return;
        }
        var gameKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'KeyA', 'KeyD', 'KeyW'];
        if (gameKeys.indexOf(event.code) === -1) {
            return;
        }
        event.preventDefault();
        state.keys[event.code] = true;
        if (!event.repeat && (event.code === 'ArrowLeft' || event.code === 'KeyA')) {
            changeFirstLane(-1);
        }
        if (!event.repeat && (event.code === 'ArrowRight' || event.code === 'KeyD')) {
            changeFirstLane(1);
        }
    });

    document.addEventListener('keyup', function (event) {
        state.keys[event.code] = false;
    });

    function changeFirstLane(direction) {
        var track = board.querySelector('.duel-track');
        if (!track) {
            return;
        }
        var car = track.querySelector('.duel-car');
        var currentLane = Number(car.dataset.lane || 1);
        currentLane = Math.max(0, Math.min(2, currentLane + direction));
        car.dataset.lane = currentLane;
        var event = new CustomEvent('duel-lane-change', { detail: currentLane });
        track.dispatchEvent(event);
    }

    window.addEventListener('mouseup', function () {
        state.mouseGas = false;
        if (state.route) {
            state.route.dragging = false;
        }
    });

    window.addEventListener('blur', function () {
        state.keys = {};
        state.mouseGas = false;
        if (state.route) {
            state.route.dragging = false;
        }
    });

    finishLevelButton.addEventListener('click', finishLevel);
    finishGameButton.addEventListener('click', function () { finishGame('manual'); });
    document.querySelectorAll('.level-tab').forEach(function (tab) {
        tab.addEventListener('click', function () { switchLevel(Number(tab.dataset.level)); });
    });

    var gameTimer = setInterval(function () {
        if (state.finished) {
            return;
        }
        state.time--;
        updateHud();
        if (state.time <= 0) {
            finishGame('time');
        }
    }, 1000);

    showIntro();
}());
