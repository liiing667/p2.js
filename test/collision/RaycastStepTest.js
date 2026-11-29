var vec2 = require("../../src/math/vec2");
var Box = require('../../src/shapes/Box');
var Ray = require('../../src/collision/Ray');
var Body = require('../../src/objects/Body');
var RaycastResult = require('../../src/collision/RaycastResult');
var World = require('../../src/world/World');

module.exports = {
	stepRaycastUsesStepStartPosition: function(test){
		// Verify that a raycast during World.step (inside a callback)
		// hits bodies at their step-start positions, not their
		// mid-step modified positions.
		var world = new World({ gravity: [0, 0] });

		// Wall body at x=0
		var wallBody = new Body({ mass: 0 });
		wallBody.addShape(new Box({ width: 1, height: 10 }));
		wallBody.position[0] = 0;
		wallBody.position[1] = 0;
		world.addBody(wallBody);

		// Sensor body to trigger beginContact during step
		var sensorBody = new Body({ mass: 1 });
		var sensorShape = new Box({ width: 1, height: 1 });
		sensorShape.sensor = true;
		sensorBody.addShape(sensorShape);
		sensorBody.position[0] = 0;
		sensorBody.position[1] = 0;
		world.addBody(sensorBody);

		var stepResult = new RaycastResult();
		var postResult = new RaycastResult();

		world.on("beginContact", function(evt){
			// Move wall to x=5 mid-step
			wallBody.position[0] = 5;
			wallBody.aabbNeedsUpdate = true;

			// Raycast during step: should hit wall at
			// its step-start position (x=0), not x=5
			var ray = new Ray({
				mode: Ray.CLOSEST,
				from: [2, 0],
				to: [-2, 0]
			});
			world.raycast(stepResult, ray);
		});

		world.step(1/60);

		// Post-step raycast: should hit wall at new position (x=5)
		var ray2 = new Ray({
			mode: Ray.CLOSEST,
			from: [10, 0],
			to: [0, 0]
		});
		world.raycast(postResult, ray2);

		// Step-time hit should be at the wall's step-start position (~x=0.5)
		test.ok(stepResult.hasHit(), "Step-time raycast should hit the wall");
		test.ok(stepResult.hitPointStep[0] > -1 && stepResult.hitPointStep[0] < 1,
			"hitPointStep x should be near 0 (step-start pos), got: " + stepResult.hitPointStep[0]);

		// Post-step hit should be at the wall's new position (~x=5.5)
		test.ok(postResult.hasHit(), "Post-step raycast should hit the wall");
		test.ok(postResult.hitPointPost[0] > 4 && postResult.hitPointPost[0] < 6,
			"hitPointPost x should be near 5 (new pos), got: " + postResult.hitPointPost[0]);

		test.done();
	},

	hitPointStepAndPostAreIndependent: function(test){
		// Verify that hitPointStep and hitPointPost are independent:
		// a post-step raycast updates hitPointPost without
		// overwriting hitPointStep.
		var world = new World({ gravity: [0, 0] });

		var wallBody = new Body({ mass: 0 });
		wallBody.addShape(new Box({ width: 1, height: 10 }));
		wallBody.position[0] = 0;
		world.addBody(wallBody);

		var sensorBody = new Body({ mass: 1 });
		var sensorShape = new Box({ width: 1, height: 1 });
		sensorShape.sensor = true;
		sensorBody.addShape(sensorShape);
		sensorBody.position[0] = 0;
		sensorBody.position[1] = 0;
		world.addBody(sensorBody);

		var result = new RaycastResult();

		world.on("beginContact", function(evt){
			wallBody.position[0] = 3;
			wallBody.aabbNeedsUpdate = true;

			var ray = new Ray({
				mode: Ray.ANY,
				from: [2, 0],
				to: [-2, 0]
			});
			world.raycast(result, ray);
		});

		world.step(1/60);

		// Save step-time values
		var stepX = result.hitPointStep[0];
		var stepY = result.hitPointStep[1];

		// Post-step raycast
		var ray2 = new Ray({
			mode: Ray.ANY,
			from: [6, 0],
			to: [0, 0]
		});
		world.raycast(result, ray2);

		// hitPointStep should be unchanged by the post-step raycast
		test.equal(result.hitPointStep[0], stepX,
			"hitPointStep should be preserved after post-step raycast");
		test.equal(result.hitPointStep[1], stepY,
			"hitPointStep y should be preserved");

		// hitPointPost should be populated from the post-step raycast
		test.ok(result.hitPointPost[0] !== 0 || result.hitPointPost[1] !== 0,
			"hitPointPost should be populated");
		test.ok(result.hitPointPost[0] > 2 && result.hitPointPost[0] < 4,
			"hitPointPost x should be near 3, got: " + result.hitPointPost[0]);

		test.done();
	},

	resetClearsHitPoints: function(test){
		var result = new RaycastResult();
		result.hitPointStep[0] = 5;
		result.hitPointStep[1] = 3;
		result.hitPointPost[0] = 7;
		result.hitPointPost[1] = 9;
		result.reset();
		test.equal(result.hitPointStep[0], 0);
		test.equal(result.hitPointStep[1], 0);
		test.equal(result.hitPointPost[0], 0);
		test.equal(result.hitPointPost[1], 0);
		test.done();
	}
};
