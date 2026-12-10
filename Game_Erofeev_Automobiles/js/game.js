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
        passedLevels: 0,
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
            text: 'Зажмите красную машину левой кнопкой мыши и ведите её по дороге по часовой стрелке. Зелёная машина показывает правильный темп. Возле каждого маяка указано его время.'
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

    function setLevelText() {
        document.getElementById('level-kicker').textContent = 'Уровень ' + state.level;
        document.getElementById('level-title').textContent = levelInfo[state.level].title;
        description.innerHTML = '';
        description.appendChild(makeElement('p', '', levelInfo[state.level].text));
        description.appendChild(makeElement('p', '', 'Условие: ' + levelInfo[state.level].goal));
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
        state.levelStats = null;
        setLevelText();
        finishLevelButton.disabled = true;
        setMessage('', '');
        setControls([{ text: 'Начать уровень', action: startLevel }]);
        board.innerHTML = '';
        var intro = makeElement('div', 'level-intro');
        intro.appendChild(makeElement('div', 'level-intro__icon', state.level));
        intro.appendChild(makeElement('h2', '', levelInfo[state.level].title));
        intro.appendChild(makeElement('p', '', levelInfo[state.level].text));
        intro.appendChild(makeElement('p', 'level-intro__goal', levelInfo[state.level].goal));
        board.appendChild(intro);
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

    function finishLevel() {
        if (!state.levelStats) {
            return;
        }
        cleanupRound();
        var passed = levelPassed();
        if (passed) {
            state.passedLevels = Math.max(state.passedLevels, state.level);
            setMessage('Уровень пройден! ' + levelResultText(), 'success');
            if (state.level === 3) {
                setControls([{ text: 'Увидеть итог игры', action: function () { finishGame('win'); } }]);
            } else {
                setControls([{ text: 'Перейти на уровень ' + (state.level + 1), action: function () {
                    state.level++;
                    showIntro();
                } }]);
            }
        } else {
            setMessage('Уровень пока не пройден. ' + levelResultText() + ' Попробуйте ещё раз.', 'error');
            setControls([
                { text: 'Повторить уровень', action: startLevel },
                { text: 'Завершить игру', light: true, action: function () { finishGame('failed'); } }
            ]);
        }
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
            levelsCompleted: reason === 'win' ? 3 : state.passedLevels,
            reason: reason,
            date: new Date().toISOString()
        };
        saveGameResult(result);
        window.location.href = 'rating.html';
    }

    function createDuelRacer(color, name, help) {
        var track = makeElement('div', 'duel-track');
        track.appendChild(makeElement('div', 'duel-track__name', name));
        [33.333, 66.666].forEach(function (position) {
            var line = makeElement('div', 'lane-line');
            line.style.left = position + '%';
            track.appendChild(line);
        });
        var car = makeCar(color, 'duel-car');
        car.dataset.lane = '1';
        track.appendChild(car);
        var finish = makeElement('div', 'duel-finish');
        track.appendChild(finish);
        track.appendChild(makeElement('div', 'duel-player-help', help));
        board.appendChild(track);
        var racer = {
            track: track,
            car: car,
            finish: finish,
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

    function addDuelObstacles(racer, distance) {
        var count = 7 + state.round;
        for (var i = 0; i < count; i++) {
            var obstacle = makeElement('div', 'duel-obstacle');
            racer.track.appendChild(obstacle);
            racer.obstacles.push({
                element: obstacle,
                distance: 150 + i * ((distance - 240) / count) + randomInt(0, 45),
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
        var distance = randomInt(950, 1100);
        var racers = [first, second];
        racers.forEach(function (racer) { addDuelObstacles(racer, distance); });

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
        setMessage('Заезд ' + state.round + ': объезжайте препятствия и доберитесь до финиша первым!', 'info');

        function render(racer) {
            var width = racer.track.clientWidth;
            var height = racer.track.clientHeight;
            var laneWidth = width / 3;
            var carTop = height - 100;
            var scale = 0.43;
            racer.car.style.left = (racer.lane * laneWidth + (laneWidth - 40) / 2) + 'px';
            racer.car.style.top = carTop + 'px';
            racer.finish.style.top = (carTop - (distance - racer.progress) * scale) + 'px';
            racer.obstacles.forEach(function (obstacle) {
                var top = carTop - (obstacle.distance - racer.progress) * scale;
                obstacle.element.style.left = (obstacle.lane * laneWidth + (laneWidth - 42) / 2) + 'px';
                obstacle.element.style.top = top + 'px';
                obstacle.element.style.display = top < -40 || top > height + 20 ? 'none' : 'block';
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
                var speed = (racer.gas ? 94 : 53) + state.round * 5 + state.level * 2;
                if (now < racer.slowUntil) {
                    speed *= 0.35;
                }
                racer.progress += speed * delta;
                racer.obstacles.forEach(function (obstacle) {
                    if (!obstacle.hit && obstacle.lane === racer.lane && Math.abs(obstacle.distance - racer.progress) < 24) {
                        hitObstacle(racer, obstacle);
                    }
                });
                render(racer);
            });

            if (first.progress >= distance || second.progress >= distance) {
                if (first.progress >= distance && second.progress >= distance) {
                    complete(first.progress > second.progress ? first : second);
                } else {
                    complete(first.progress >= distance ? first : second);
                }
                return;
            }
            if (state.roundElapsed >= 25) {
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
            success: false,
            slope: randomInt(-7, 7)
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
        var line = makeElement('div', 'timing-road__line');
        line.style.transform = 'rotate(' + (car.slope / 8) + 'deg)';
        road.appendChild(line);
        var finish = makeElement('div', 'timing-finish');
        road.appendChild(finish);
        var carElement = makeCar(index === 0 ? 'red' : 'blue', 'timing-car');
        road.appendChild(carElement);
        row.appendChild(road);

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
        car.finishElement = finish;
        car.stopButton = stop;
        carElement.addEventListener('dblclick', function () { stopTimingCar(car); });
        renderTimingCar(car);
        return car;
    }

    function renderTimingCar(car) {
        var width = car.road.clientWidth;
        var maxLeft = Math.max(100, width - 78);
        car.element.style.left = (20 + (maxLeft - 20) * car.progress) + 'px';
        car.element.style.top = (31 + car.slope * car.progress) + 'px';
        car.finishElement.style.left = (maxLeft + 42) + 'px';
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

        window.addEventListener('resize', function () {
            cars.forEach(renderTimingCar);
        });
    }

    function routePoint(route, progress) {
        var angle = -Math.PI / 2 + progress * Math.PI * 2;
        return {
            x: route.cx + route.pathX * Math.cos(angle),
            y: route.cy + route.pathY * Math.sin(angle)
        };
    }

    function positionRouteCar(car, route, progress) {
        var point = routePoint(route, progress);
        car.style.left = point.x + 'px';
        car.style.top = point.y + 'px';
    }

    function startRouteRound() {
        board.innerHTML = '';
        var routeBoard = makeElement('div', 'route-board');
        board.appendChild(routeBoard);
        var width = routeBoard.clientWidth;
        var height = routeBoard.clientHeight;
        var radiusX = randomInt(Math.round(width * 0.27), Math.round(width * 0.32));
        var radiusY = randomInt(135, 160);
        var route = {
            board: routeBoard,
            cx: width / 2,
            cy: height / 2,
            pathX: radiusX - 13,
            pathY: radiusY - 13,
            progress: 0,
            guideProgress: 0,
            dragging: false,
            finalTime: randomInt(15, 17) - (state.round - 1) * 0.5,
            lastPenalty: -2,
            exact: 0,
            beacons: []
        };
        state.route = route;
        var loop = makeElement('div', 'route-loop');
        loop.style.width = radiusX * 2 + 'px';
        loop.style.height = radiusY * 2 + 'px';
        loop.style.left = (route.cx - radiusX) + 'px';
        loop.style.top = (route.cy - radiusY) + 'px';
        routeBoard.appendChild(loop);

        route.playerCar = makeCar('red', 'route-car');
        route.guideCar = makeCar('green', 'route-guide');
        routeBoard.appendChild(route.guideCar);
        routeBoard.appendChild(route.playerCar);
        route.info = makeElement('div', 'route-info');
        routeBoard.appendChild(route.info);
        routeBoard.appendChild(makeElement('div', 'route-help', 'Зажмите красную машину и ведите её по дороге'));

        [0.25, 0.5, 0.75].forEach(function (position, index) {
            var target = route.finalTime * position;
            var beaconElement = makeElement('div', 'route-beacon', index + 1);
            var point = routePoint(route, position);
            beaconElement.style.left = point.x + 'px';
            beaconElement.style.top = point.y + 'px';
            beaconElement.appendChild(makeElement('small', '', target.toFixed(1) + ' c'));
            routeBoard.appendChild(beaconElement);
            route.beacons.push({ position: position, target: target, passed: false, element: beaconElement });
        });

        positionRouteCar(route.playerCar, route, 0);
        positionRouteCar(route.guideCar, route, 0);
        state.activeRound = true;
        state.roundElapsed = 0;
        state.lastFrame = performance.now();
        setMessage('Заезд ' + state.round + ': проходите маяки в указанное время и завершите круг.', 'info');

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
            var normalizedX = (x - route.cx) / route.pathX;
            var normalizedY = (y - route.cy) / route.pathY;
            var radial = Math.sqrt(normalizedX * normalizedX + normalizedY * normalizedY);
            if (Math.abs(radial - 1) > 0.2) {
                routeBoard.classList.add('route-board--offroad');
                if (state.roundElapsed - route.lastPenalty > 0.8) {
                    route.lastPenalty = state.roundElapsed;
                    changeScore(-5);
                    setMessage('Машина съехала с дороги. Штраф 5 очков.', 'error');
                }
                return;
            }
            routeBoard.classList.remove('route-board--offroad');
            var angle = Math.atan2(normalizedY, normalizedX);
            var next = (angle + Math.PI / 2) / (Math.PI * 2);
            next = (next + 1) % 1;
            var current = route.progress % 1;
            var delta = next - current;
            if (delta > 0.5) {
                delta -= 1;
            } else if (delta < -0.5) {
                delta += 1;
            }
            if (delta < -0.08 || delta > 0.15) {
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
                state.levelStats.finishes++;
                changeScore(100 * multiplier());
                endRound('Круг завершён! Точных маяков: ' + route.exact + ' из 3. За финиш начислено 200 очков.', 'success');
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
