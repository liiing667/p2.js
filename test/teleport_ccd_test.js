var p2 = require('../src/p2.js');
var vec2 = p2.vec2;

module.exports = {
    setUp: function(callback) {
        callback();
    },

    tearDown: function(callback) {
        callback();
    },

    teleportCcd: function(test) {
        var world = new p2.World({ gravity: [0, 0] });

        var wallA = new p2.Body({ mass: 0, position: [4, 0] });
        wallA.addShape(new p2.Box({ width: 1, height: 10 }));
        wallA.id = 100;

        var wallB = new p2.Body({ mass: 0, position: [8, 0] });
        wallB.addShape(new p2.Box({ width: 1, height: 10 }));
        wallB.id = 200;

        world.addBody(wallA);
        world.addBody(wallB);

        var bullet = new p2.Body({
            mass: 1,
            position: [0, 0],
            ccdSpeedThreshold: 0.1,
            ccdIterations: 10
        });
        bullet.addShape(new p2.Circle({ radius: 0.25 }));
        bullet.id = 999;
        world.addBody(bullet);

        world.step(1 / 60);

        var records = [];
        var origRaycast = p2.World.prototype.raycast;

        function stepAndRecord(label, setupFn) {
            setupFn(bullet);

            var scanFrom = null;
            var scanTo = null;
            var hitWalls = [];

            p2.World.prototype.raycast = function(result, ray) {
                if (scanFrom === null) {
                    scanFrom = vec2.clone(ray.from);
                    scanTo = vec2.clone(ray.to);
                }
                var r = origRaycast.call(this, result, ray);
                if (result.hasHit()) {
                    hitWalls.push({
                        wallId: result.body.id,
                        fraction: +result.fraction.toFixed(6)
                    });
                }
                return r;
            };

            world.step(1 / 60);
            p2.World.prototype.raycast = origRaycast;

            records.push({
                label: label,
                scanFrom: scanFrom ? [scanFrom[0], scanFrom[1]] : null,
                scanTo: scanTo ? [scanTo[0], scanTo[1]] : null,
                hitWalls: hitWalls,
                finalPos: [bullet.position[0], bullet.position[1]],
                prevPos: [bullet.previousPosition[0], bullet.previousPosition[1]],
                contacts: world.narrowphase.contactEquations.length
            });
        }

        stepAndRecord('Normal integration', function(b) {
            vec2.set(b.position, 0, 0);
            vec2.set(b.previousPosition, 0, 0);
            vec2.set(b.velocity, 3000, 0);
            b.aabbNeedsUpdate = true;
        });

        stepAndRecord('Teleport (.teleport)', function(b) {
            b.teleport([10, 0]);
            vec2.set(b.velocity, -3000, 0);
        });

        stepAndRecord('Teleport (raw set)', function(b) {
            vec2.set(b.position, 10, 0);
            vec2.set(b.velocity, -3000, 0);
            b.aabbNeedsUpdate = true;
        });

        test.equal(records.length, 3, 'Three scenarios recorded');

        var r0 = records[0];
        test.ok(r0.scanFrom !== null, 'Normal: scan recorded');
        test.ok(Math.abs(r0.scanFrom[0] - 0) < 0.01, 'Normal: scan from x=0');
        test.ok(r0.hitWalls.length >= 1, 'Normal: at least one wall hit');
        test.equal(r0.hitWalls[0].wallId, 100, 'Normal: first hit is wallA id=100');

        var r1 = records[1];
        test.ok(r1.scanFrom !== null, 'Teleport: scan recorded');
        test.ok(Math.abs(r1.scanFrom[0] - 10) < 0.01, 'Teleport: scan from x=10 new position');
        test.ok(r1.hitWalls.length >= 1, 'Teleport: at least one wall hit');

        var r2 = records[2];
        test.ok(r2.scanFrom !== null, 'Raw set: scan recorded');
        test.ok(Math.abs(r2.scanFrom[0] - 10) < 0.01, 'Raw set: scan from x=10 new position');

        console.log('\n=== CCD Scan Results ===');
        console.log('Scenario              | Scan Start            | Hit Walls');
        console.log('----------------------|-----------------------|------------------');
        records.forEach(function(r) {
            var start = r.scanFrom
                ? ('(' + r.scanFrom[0].toFixed(3) + ', ' + r.scanFrom[1].toFixed(3) + ')')
                : 'null';
            var hits = r.hitWalls.length > 0
                ? r.hitWalls.map(function(h) { return 'id=' + h.wallId + ' @' + h.fraction; }).join(', ')
                : '(none)';
            console.log(
                r.label.padEnd(22) + '| ' +
                start.padEnd(22) + '| ' +
                hits
            );
        });

        console.log('\n=== previousPosition after step ===');
        records.forEach(function(r) {
            console.log(r.label + ': prevPos=(' + r.prevPos[0].toFixed(3) + ', ' + r.prevPos[1].toFixed(3) +
                ')  finalPos=(' + r.finalPos[0].toFixed(3) + ', ' + r.finalPos[1].toFixed(3) +
                ')  contacts=' + r.contacts);
        });

        test.done();
    }
};
