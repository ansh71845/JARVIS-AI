/* J.A.R.V.I.S. original mechanical exosuit sculpture.
 * A custom Three.js model built from parametric geometry. Geometry is original;
 * NASA's Robonaut 2 materials were consulted only for real-world robotics cues.
 * Reference: https://science.nasa.gov/3d-resources/robonaut-2/
 * No NASA/GM marks, model mesh, film-character geometry, or external image payloads are used.
 */
(function (root) {
  'use strict';

  if (!root || !root.document) return;
  var THREE = null;
  var api = {
    ready: false,
    pulse: function () {},
    update: function () {},
    dispose: function () {}
  };
  root.JarvisExosuit3D = api;

  function init() {
    THREE = root.THREE;
    var stage = document.getElementById('coreSceneStage');
    var canvas = document.getElementById('coreSceneCanvas');
    if (!stage || !canvas || !THREE || !THREE.WebGLRenderer) return;
    if (stage.dataset.exosuitMounted === 'true') return;
    stage.dataset.exosuitMounted = 'true';

    var renderer;
    var scene;
    var camera;
    var rig;
    var head;
    var coreLens;
    var coreRings = [];
    var animationId = 0;
    var lastFrame = 0;
    var stageVisible = true;
    var visibilityObserver = null;
    var elapsed = 0;
    var targetYaw = -0.085;
    var targetPitch = 0.015;
    var pulseEnergy = 0;
    var activity = 0;
    var disposed = false;
    var reducedMotion = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var resizeObserver = null;

    function material(color, metalness, roughness, emissive, emissiveIntensity) {
      return new THREE.MeshStandardMaterial({
        color: color,
        metalness: metalness,
        roughness: roughness,
        emissive: emissive || 0x000000,
        emissiveIntensity: emissiveIntensity || 0
      });
    }

    var titanium = material(0x657985, 0.88, 0.32);
    var titaniumLight = material(0x9aaab0, 0.83, 0.29);
    var gunmetal = material(0x263943, 0.9, 0.38);
    var graphite = material(0x101b24, 0.72, 0.5);
    var darkRubber = material(0x080e13, 0.12, 0.8);
    var edgeMetal = material(0x435963, 0.92, 0.27);
    var glass = material(0x06131b, 0.78, 0.13, 0x0b5268, 0.18);
    var cyan = material(0x7ce5f3, 0.58, 0.24, 0x1689a5, 1.45);
    var cyanDim = material(0x2c91a5, 0.65, 0.34, 0x0a5268, 0.72);
    var corePowerMaterial = material(0x7ce5f3, 0.58, 0.2, 0x1689a5, 1.45);
    var amber = material(0xe4ae69, 0.78, 0.3, 0x6a3510, 0.38);
    var whiteMetal = material(0xc1cbd0, 0.82, 0.28);

    function addMesh(parent, geometry, mat, x, y, z, sx, sy, sz) {
      var mesh = new THREE.Mesh(geometry, mat);
      mesh.position.set(x || 0, y || 0, z || 0);
      if (sx !== undefined) mesh.scale.set(sx, sy, sz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }

    function sphere(parent, x, y, z, sx, sy, sz, mat, widthSegments) {
      return addMesh(parent, new THREE.SphereGeometry(1, widthSegments || 32, 24), mat,
        x, y, z, sx, sy, sz);
    }

    function cylinder(parent, x, y, z, radiusTop, radiusBottom, length, mat, rotationX) {
      var mesh = addMesh(parent,
        new THREE.CylinderGeometry(radiusTop, radiusBottom, length, 32, 1, false),
        mat, x, y, z);
      if (rotationX) mesh.rotation.x = rotationX;
      return mesh;
    }

    function disc(parent, x, y, z, radius, depth, mat) {
      return cylinder(parent, x, y, z, radius, radius, depth, mat, Math.PI / 2);
    }

    function plate(parent, points, depth, z, mat, bevel) {
      var shape = new THREE.Shape();
      shape.moveTo(points[0][0], points[0][1]);
      for (var i = 1; i < points.length; i += 1) {
        shape.lineTo(points[i][0], points[i][1]);
      }
      shape.closePath();
      var geometry = new THREE.ExtrudeGeometry(shape, {
        depth: depth,
        bevelEnabled: true,
        bevelSegments: 3,
        steps: 1,
        bevelSize: bevel || 0.035,
        bevelThickness: bevel || 0.035,
        curveSegments: 8
      });
      geometry.computeVertexNormals();
      return addMesh(parent, geometry, mat, 0, 0, z);
    }

    function tube(parent, points, radius, mat, segments) {
      var vectors = points.map(function (point) {
        return new THREE.Vector3(point[0], point[1], point[2]);
      });
      var curve = new THREE.CatmullRomCurve3(vectors);
      var geometry = new THREE.TubeGeometry(curve, segments || 24, radius, 8, false);
      return addMesh(parent, geometry, mat, 0, 0, 0);
    }

    function between(parent, a, b, radiusA, radiusB, mat, radialSegments) {
      var start = new THREE.Vector3(a[0], a[1], a[2]);
      var end = new THREE.Vector3(b[0], b[1], b[2]);
      var direction = new THREE.Vector3().subVectors(end, start);
      var length = direction.length();
      var mesh = addMesh(parent,
        new THREE.CylinderGeometry(radiusB, radiusA, length, radialSegments || 28, 1, false),
        mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
      return mesh;
    }

    function torus(parent, x, y, z, radius, tubeRadius, mat, rotationX) {
      var mesh = addMesh(parent, new THREE.TorusGeometry(radius, tubeRadius, 12, 64),
        mat, x, y, z);
      if (rotationX) mesh.rotation.x = rotationX;
      return mesh;
    }

    function bolt(parent, x, y, z, radius, mat) {
      disc(parent, x, y, z, radius, 0.025, mat);
      var slot = addMesh(parent, new THREE.BoxGeometry(radius * 1.05, 0.012, 0.012),
        darkRubber, x, y, z + 0.024);
      slot.rotation.z = -0.28;
    }

    function addPanelSeam(parent, side, y, startZ, mat) {
      tube(parent, [
        [side * 0.12, y + 0.06, startZ],
        [side * 0.36, y + 0.13, startZ + 0.01],
        [side * 0.59, y + 0.02, startZ + 0.01],
        [side * 0.72, y - 0.16, startZ]
      ], 0.012, mat, 14);
    }

    function buildHelmet() {
      head = new THREE.Group();
      head.position.set(0, 1.92, 0.015);
      rig.add(head);

      sphere(head, 0, 0, 0, 0.43, 0.51, 0.355, titanium, 48);
      sphere(head, 0, 0.055, -0.055, 0.40, 0.47, 0.34, gunmetal, 40);

      // Angular outer shell with a low crown and a broad lower jaw.
      plate(head, [
        [-0.37, 0.15], [-0.32, 0.39], [-0.18, 0.49], [0.16, 0.49],
        [0.34, 0.34], [0.38, 0.08], [0.31, -0.29], [0.17, -0.43],
        [-0.17, -0.43], [-0.33, -0.25]
      ], 0.11, 0.285, titaniumLight, 0.045);

      // Deep smoked-glass sensor visor, deliberately one continuous optical band.
      plate(head, [
        [-0.30, 0.15], [-0.22, 0.235], [0.22, 0.235], [0.305, 0.145],
        [0.275, -0.035], [0.18, -0.13], [-0.18, -0.13], [-0.275, -0.035]
      ], 0.055, 0.405, glass, 0.022);

      // Visor rim and subtle horizontal scan line.
      tube(head, [
        [-0.29, 0.14, 0.47], [-0.20, 0.22, 0.47],
        [0.20, 0.22, 0.47], [0.295, 0.135, 0.47],
        [0.265, -0.025, 0.47], [0.17, -0.12, 0.47],
        [-0.17, -0.12, 0.47], [-0.265, -0.025, 0.47]
      ], 0.012, edgeMetal, 40);
      tube(head, [[-0.21, 0.025, 0.475], [-0.07, 0.012, 0.48],
        [0.08, 0.012, 0.48], [0.21, 0.025, 0.475]], 0.008, cyanDim, 16);

      // Stereo camera apertures and recessed depth sensor.
      [-1, 1].forEach(function (side) {
        sphere(head, side * 0.13, 0.06, 0.485, 0.032, 0.032, 0.016, cyan, 20);
        sphere(head, side * 0.13, 0.06, 0.502, 0.012, 0.012, 0.008, whiteMetal, 16);
      });
      disc(head, 0, -0.225, 0.43, 0.052, 0.026, edgeMetal);
      sphere(head, 0, -0.225, 0.452, 0.022, 0.022, 0.011, cyanDim, 16);

      // Chin, cheek guards, acoustic/vent slots, fasteners.
      plate(head, [[-0.23, -0.17], [-0.17, -0.34], [0, -0.39],
        [0.17, -0.34], [0.23, -0.17], [0.13, -0.23], [-0.13, -0.23]],
        0.06, 0.37, graphite, 0.018);
      [-1, 1].forEach(function (side) {
        plate(head, [[side * 0.28, -0.12], [side * 0.35, -0.18],
          [side * 0.30, -0.31], [side * 0.22, -0.35],
          [side * 0.20, -0.22]], 0.035, 0.41, edgeMetal, 0.012);
        for (var i = 0; i < 4; i += 1) {
          var yy = -0.265 + i * 0.026;
          tube(head, [[side * 0.035, yy, 0.45], [side * 0.13, yy, 0.445]],
            0.0055, titaniumLight, 6);
        }
        bolt(head, side * 0.285, 0.30, 0.43, 0.018, amber);
      });

      // Crown plates and narrow raised center spine.
      plate(head, [[-0.16, 0.43], [-0.11, 0.51], [0.11, 0.51],
        [0.17, 0.43], [0.11, 0.37], [-0.11, 0.37]], 0.025, 0.38, edgeMetal, 0.012);
      tube(head, [[0, 0.47, 0.43], [0, 0.38, 0.455],
        [0, 0.29, 0.47]], 0.009, amber, 12);
      return head;
    }

    function buildNeck() {
      cylinder(rig, 0, 1.34, 0, 0.23, 0.27, 0.34, graphite);
      cylinder(rig, 0, 1.45, 0, 0.18, 0.18, 0.055, edgeMetal);
      torus(rig, 0, 1.40, 0.02, 0.22, 0.026, titaniumLight, Math.PI / 2);
      torus(rig, 0, 1.29, 0.02, 0.245, 0.018, amber, Math.PI / 2);
      [-1, 1].forEach(function (side) {
        sphere(rig, side * 0.245, 1.35, 0, 0.08, 0.11, 0.09, titanium);
        between(rig, [side * 0.23, 1.32, -0.02], [side * 0.29, 1.07, -0.03],
          0.045, 0.035, darkRubber, 16);
      });
    }

    function buildTorso() {
      // Structural inner body; armor panels are layered over this core.
      sphere(rig, 0, 0.19, -0.015, 0.91, 1.02, 0.44, graphite, 40);
      plate(rig, [
        [-0.48, 1.13], [-0.88, 0.91], [-0.96, 0.48], [-0.83, -0.39],
        [-0.52, -0.92], [0.52, -0.92], [0.83, -0.39], [0.96, 0.48],
        [0.88, 0.91], [0.48, 1.13], [0.22, 1.03], [-0.22, 1.03]
      ], 0.22, 0.35, titanium, 0.07);

      // High collar and clavicle protection.
      plate(rig, [[-0.32, 1.20], [-0.48, 1.02], [-0.26, 0.88],
        [0, 0.94], [0.26, 0.88], [0.48, 1.02], [0.32, 1.20]],
        0.12, 0.52, edgeMetal, 0.035);
      plate(rig, [[-0.29, 1.11], [-0.18, 1.03], [0, 1.075],
        [0.18, 1.03], [0.29, 1.11], [0.18, 1.16], [-0.18, 1.16]],
        0.05, 0.66, graphite, 0.018);

      // Two large pectoral plates with beveled shoulders and lower chamfers.
      plate(rig, [[-0.78, 0.82], [-0.42, 0.96], [-0.08, 0.82],
        [-0.10, 0.27], [-0.31, 0.12], [-0.73, 0.23], [-0.87, 0.48]],
        0.11, 0.60, titaniumLight, 0.04);
      plate(rig, [[0.78, 0.82], [0.42, 0.96], [0.08, 0.82],
        [0.10, 0.27], [0.31, 0.12], [0.73, 0.23], [0.87, 0.48]],
        0.11, 0.60, titaniumLight, 0.04);

      // Dark insets inside the breastplate to break up the large surfaces.
      plate(rig, [[-0.70, 0.68], [-0.41, 0.81], [-0.18, 0.72],
        [-0.19, 0.56], [-0.46, 0.48], [-0.72, 0.52]],
        0.025, 0.72, gunmetal, 0.012);
      plate(rig, [[0.70, 0.68], [0.41, 0.81], [0.18, 0.72],
        [0.19, 0.56], [0.46, 0.48], [0.72, 0.52]],
        0.025, 0.72, gunmetal, 0.012);

      // Abdominal armor: separate overlapping bands with machined gaps.
      for (var row = 0; row < 3; row += 1) {
        var y = -0.13 - row * 0.22;
        var width = 0.68 - row * 0.075;
        plate(rig, [[-width, y + 0.10], [-width + 0.12, y + 0.15],
          [width - 0.12, y + 0.15], [width, y + 0.10],
          [width - 0.06, y - 0.055], [0, y - 0.10],
          [-width + 0.06, y - 0.055]], 0.065, 0.59 - row * 0.015,
          row === 1 ? titanium : edgeMetal, 0.022);
      }

      // Side rib panels, service covers and fine vertical seams.
      [-1, 1].forEach(function (side) {
        plate(rig, [[side * 0.73, 0.25], [side * 0.87, 0.30],
          [side * 0.82, -0.28], [side * 0.68, -0.43],
          [side * 0.61, -0.12]], 0.055, 0.53, graphite, 0.022);
        tube(rig, [[side * 0.78, 0.24, 0.62], [side * 0.72, -0.01, 0.66],
          [side * 0.66, -0.26, 0.64]], 0.011, titaniumLight, 16);
        plate(rig, [[side * 0.78, -0.50], [side * 0.62, -0.57],
          [side * 0.46, -0.82], [side * 0.65, -0.90],
          [side * 0.82, -0.70]], 0.05, 0.46, gunmetal, 0.02);
        bolt(rig, side * 0.75, 0.37, 0.69, 0.022, amber);
        bolt(rig, side * 0.66, -0.54, 0.59, 0.017, titaniumLight);
      });

      // Central power module housing and concentric mechanical bezel.
      plate(rig, [[-0.30, 0.55], [-0.23, 0.69], [0.23, 0.69],
        [0.30, 0.55], [0.24, 0.02], [-0.24, 0.02]],
        0.10, 0.79, graphite, 0.03);
      disc(rig, 0, 0.39, 0.93, 0.295, 0.11, edgeMetal);
      disc(rig, 0, 0.39, 1.005, 0.249, 0.08, graphite);
      torus(rig, 0, 0.39, 1.055, 0.238, 0.023, titaniumLight, 0);
      torus(rig, 0, 0.39, 1.074, 0.198, 0.010, cyanDim, 0);
      disc(rig, 0, 0.39, 1.075, 0.176, 0.045, glass);
      coreLens = sphere(rig, 0, 0.39, 1.12, 0.09, 0.09, 0.035, corePowerMaterial, 32);
      coreLens.material = cyan;

      // Twelve indexed rim fasteners, small etched marks, and heat vents.
      for (var boltIndex = 0; boltIndex < 12; boltIndex += 1) {
        var angle = boltIndex * Math.PI / 6;
        bolt(rig, Math.cos(angle) * 0.265, 0.39 + Math.sin(angle) * 0.265,
          1.058, 0.012, boltIndex % 3 === 0 ? amber : titaniumLight);
      }
      for (var ventSide = -1; ventSide <= 1; ventSide += 2) {
        for (var vent = 0; vent < 5; vent += 1) {
          var vx = ventSide * (0.41 + vent * 0.012);
          var vy = 0.91 - vent * 0.035;
          tube(rig, [[vx, vy, 0.785], [vx + ventSide * 0.13, vy - 0.035, 0.785]],
            0.006, darkRubber, 5);
        }
      }

      // Lower belt / waist transition.
      plate(rig, [[-0.58, -0.83], [-0.43, -0.99], [0.43, -0.99],
        [0.58, -0.83], [0.46, -1.08], [-0.46, -1.08]],
        0.14, 0.44, titanium, 0.035);
      plate(rig, [[-0.25, -0.94], [-0.18, -1.02], [0.18, -1.02],
        [0.25, -0.94], [0.17, -0.87], [-0.17, -0.87]],
        0.055, 0.61, graphite, 0.015);
      torus(rig, 0, -0.95, 0.57, 0.105, 0.012, amber, 0);

      // Fine panel channels and fasteners along the main chest.
      [-1, 1].forEach(function (side) {
        addPanelSeam(rig, side, 0.70, 0.77, edgeMetal);
        bolt(rig, side * 0.48, 0.88, 0.79, 0.018, titaniumLight);
        bolt(rig, side * 0.55, 0.19, 0.71, 0.015, amber);
      });
    }

    function buildShoulderAndArm(side) {
      var shoulderX = side * 0.97;
      sphere(rig, shoulderX, 0.92, 0.02, 0.37, 0.39, 0.39, graphite);
      sphere(rig, shoulderX, 0.95, 0.15, 0.33, 0.34, 0.31, titanium);
      torus(rig, shoulderX, 0.93, 0.34, 0.255, 0.018, titaniumLight, 0);

      // Outer shoulder cap has a stepped edge and a narrow warm marker.
      plate(rig, [
        [side * 0.71, 1.24], [side * 0.98, 1.38], [side * 1.30, 1.24],
        [side * 1.43, 0.99], [side * 1.29, 0.70],
        [side * 1.01, 0.61], [side * 0.78, 0.78]
      ], 0.16, 0.42, titaniumLight, 0.045);
      plate(rig, [
        [side * 1.00, 1.30], [side * 1.27, 1.18],
        [side * 1.35, 1.00], [side * 1.23, 0.82],
        [side * 1.04, 0.79], [side * 0.89, 0.95]
      ], 0.035, 0.61, gunmetal, 0.018);
      tube(rig, [[side * 0.84, 1.21, 0.66], [side * 1.02, 1.28, 0.67],
        [side * 1.24, 1.17, 0.66]], 0.012, amber, 14);
      bolt(rig, side * 1.26, 0.89, 0.64, 0.02, titaniumLight);

      var elbowX = side * 1.25;
      sphere(rig, elbowX, 0.38, 0, 0.245, 0.25, 0.25, graphite);
      disc(rig, elbowX, 0.38, 0.245, 0.17, 0.065, edgeMetal);
      disc(rig, elbowX, 0.38, 0.29, 0.104, 0.045, titaniumLight);
      disc(rig, elbowX, 0.38, 0.322, 0.055, 0.03, darkRubber);

      // Upper arm actuator and protective shell.
      between(rig, [side * 1.00, 0.77, 0.02], [side * 1.25, 0.43, 0.02],
        0.19, 0.16, edgeMetal);
      between(rig, [side * 1.02, 0.74, 0.14], [side * 1.22, 0.45, 0.15],
        0.12, 0.105, titanium);
      plate(rig, [
        [side * 0.98, 0.84], [side * 1.15, 0.80],
        [side * 1.37, 0.48], [side * 1.26, 0.28],
        [side * 1.10, 0.36], [side * 0.98, 0.59]
      ], 0.09, 0.25, titaniumLight, 0.03);
      tube(rig, [[side * 1.05, 0.66, 0.38], [side * 1.14, 0.55, 0.38],
        [side * 1.27, 0.43, 0.36]], 0.009, amber, 12);

      // Forearm housing: broader near elbow, narrower at wrist.
      between(rig, [side * 1.27, 0.30, 0.02], [side * 1.48, -0.47, 0.02],
        0.19, 0.135, graphite);
      between(rig, [side * 1.28, 0.24, 0.13], [side * 1.47, -0.43, 0.13],
        0.15, 0.11, titanium);
      plate(rig, [
        [side * 1.14, 0.25], [side * 1.37, 0.31],
        [side * 1.58, -0.32], [side * 1.52, -0.56],
        [side * 1.35, -0.52], [side * 1.20, -0.15]
      ], 0.12, 0.30, titaniumLight, 0.035);
      plate(rig, [
        [side * 1.23, 0.15], [side * 1.36, 0.20],
        [side * 1.49, -0.31], [side * 1.43, -0.40],
        [side * 1.32, -0.32]
      ], 0.03, 0.45, gunmetal, 0.015);
      tube(rig, [[side * 1.28, 0.12, 0.47], [side * 1.35, -0.14, 0.48],
        [side * 1.45, -0.39, 0.45]], 0.012, edgeMetal, 14);
      tube(rig, [[side * 1.36, 0.05, 0.48], [side * 1.43, -0.20, 0.49]],
        0.007, amber, 9);

      // Wrist gimbal with paired circular bearings.
      sphere(rig, side * 1.49, -0.48, 0.03, 0.17, 0.16, 0.16, graphite);
      disc(rig, side * 1.49, -0.48, 0.19, 0.13, 0.07, titaniumLight);

      // Palm and five segmented digits, posed in a relaxed open mechanical hand.
      sphere(rig, side * 1.53, -0.73, 0.02, 0.18, 0.22, 0.115, gunmetal);
      plate(rig, [
        [side * 1.39, -0.63], [side * 1.52, -0.60],
        [side * 1.66, -0.70], [side * 1.64, -0.83],
        [side * 1.49, -0.87], [side * 1.39, -0.77]
      ], 0.055, 0.13, titanium, 0.018);

      var fingerStarts = [
        [1.40, -0.80], [1.47, -0.89], [1.55, -0.91], [1.63, -0.86]
      ];
      fingerStarts.forEach(function (finger, index) {
        var x = finger[0] * side;
        var y = finger[1];
        var length = 0.16 - Math.abs(index - 1.5) * 0.018;
        var endX = x + side * (0.025 + (index - 1.5) * 0.012);
        var endY = y - length;
        between(rig, [x, y, 0.06], [endX, endY, 0.06], 0.035, 0.026, titaniumLight, 12);
        sphere(rig, endX, endY, 0.06, 0.028, 0.031, 0.029, edgeMetal, 16);
        between(rig, [endX, endY, 0.06], [endX, endY - 0.075, 0.055],
          0.025, 0.018, titanium, 10);
        sphere(rig, endX, endY - 0.075, 0.055, 0.022, 0.024, 0.024, darkRubber, 12);
      });
      // Opposing thumb with two articulated knuckles.
      between(rig, [side * 1.39, -0.70, 0.08], [side * 1.30, -0.78, 0.08],
        0.048, 0.04, titaniumLight, 12);
      between(rig, [side * 1.30, -0.78, 0.08], [side * 1.25, -0.88, 0.06],
        0.04, 0.024, titanium, 12);
      sphere(rig, side * 1.25, -0.88, 0.06, 0.027, 0.03, 0.024, darkRubber, 12);

      // Small access ports and wrist hardware.
      for (var port = 0; port < 3; port += 1) {
        sphere(rig, side * (1.38 + port * 0.045), -0.30 - port * 0.018,
          0.472, 0.012, 0.012, 0.008, port === 1 ? amber : cyanDim, 12);
      }
    }

    function buildBackpack() {
      // Compact power and cooling pack, partly visible around the shoulders.
      plate(rig, [[-0.52, 0.90], [-0.42, 1.11], [0.42, 1.11],
        [0.52, 0.90], [0.44, -0.62], [-0.44, -0.62]],
        0.28, -0.47, graphite, 0.045);
      [-1, 1].forEach(function (side) {
        sphere(rig, side * 0.43, 0.54, -0.49, 0.13, 0.60, 0.18, edgeMetal);
        cylinder(rig, side * 0.43, 0.63, -0.62, 0.065, 0.065, 0.82, darkRubber);
        for (var fin = 0; fin < 5; fin += 1) {
          plate(rig, [[side * 0.30, 0.44 - fin * 0.16],
            [side * 0.49, 0.47 - fin * 0.16],
            [side * 0.49, 0.41 - fin * 0.16],
            [side * 0.30, 0.38 - fin * 0.16]],
            0.04, -0.29, titanium, 0.01);
        }
        torus(rig, side * 0.43, 0.92, -0.50, 0.10, 0.016, amber, Math.PI / 2);
      });
      plate(rig, [[-0.24, 0.77], [0.24, 0.77], [0.19, -0.40],
        [-0.19, -0.40]], 0.08, -0.64, gunmetal, 0.022);
      tube(rig, [[-0.17, 0.71, -0.53], [-0.17, 0.10, -0.54],
        [-0.10, -0.43, -0.53]], 0.024, edgeMetal, 18);
      tube(rig, [[0.17, 0.71, -0.53], [0.17, 0.10, -0.54],
        [0.10, -0.43, -0.53]], 0.024, edgeMetal, 18);
    }

    function buildLowerBody() {
      // Pelvis and hip bearings connect the upper frame to articulated legs.
      sphere(rig, 0, -1.23, -0.02, 0.60, 0.40, 0.36, graphite, 36);
      plate(rig, [[-0.57,-1.04],[-0.48,-1.25],[-0.30,-1.45],[0,-1.50],[0.30,-1.45],[0.48,-1.25],[0.57,-1.04],[0.32,-1.17],[0,-1.27],[-0.32,-1.17]], 0.14, 0.39, titanium, 0.035);
      plate(rig, [[-0.21,-1.12],[-0.15,-1.34],[0,-1.40],[0.15,-1.34],[0.21,-1.12]], 0.05, 0.56, graphite, 0.015);
      [-1,1].forEach(function(side) {
        var hip=side*0.43, knee=side*0.48, ankle=side*0.50;
        sphere(rig,hip,-1.47,0.02,0.27,0.28,0.27,graphite,24);
        disc(rig,hip,-1.47,0.29,0.18,0.06,edgeMetal);
        disc(rig,hip,-1.47,0.33,0.11,0.035,titaniumLight);
        between(rig,[hip,-1.52,0],[knee,-2.32,0],0.22,0.16,graphite,28);
        between(rig,[side*0.44,-1.58,0.18],[knee,-2.23,0.18],0.13,0.10,edgeMetal,24);
        plate(rig,[[side*.20,-1.48],[side*.40,-1.39],[side*.68,-1.48],[side*.77,-1.78],[side*.68,-2.15],[side*.51,-2.28],[side*.29,-2.16],[side*.19,-1.83]],0.12,0.31,titaniumLight,0.03);
        plate(rig,[[side*.34,-1.60],[side*.49,-1.52],[side*.62,-1.65],[side*.59,-2.05],[side*.49,-2.15],[side*.37,-2.05]],0.04,0.45,gunmetal,0.014);
        tube(rig,[[side*.27,-1.70,.47],[side*.31,-1.92,.48],[side*.36,-2.12,.46]],0.011,edgeMetal,14);
        sphere(rig,knee,-2.34,0.02,0.25,0.24,0.24,graphite,24);
        disc(rig,knee,-2.34,0.27,0.19,0.065,edgeMetal);
        disc(rig,knee,-2.34,0.32,0.13,0.04,titaniumLight);
        between(rig,[knee,-2.43,0],[ankle,-3.29,0],0.17,0.12,graphite,24);
        between(rig,[side*.50,-2.50,.14],[ankle,-3.23,.14],0.11,0.085,edgeMetal,20);
        plate(rig,[[side*.27,-2.48],[side*.48,-2.52],[side*.69,-2.60],[side*.66,-3.18],[side*.52,-3.33],[side*.31,-3.22],[side*.23,-2.85]],0.12,0.29,titanium,0.03);
        plate(rig,[[side*.40,-2.67],[side*.54,-2.61],[side*.61,-2.80],[side*.57,-3.13],[side*.48,-3.22],[side*.38,-3.11]],0.04,0.44,titaniumLight,0.016);
        tube(rig,[[side*.33,-2.73,.48],[side*.36,-2.96,.49],[side*.40,-3.16,.47]],0.01,edgeMetal,12);
        sphere(rig,ankle,-3.30,0.02,0.17,0.17,0.18,graphite,20);
        torus(rig,ankle,-3.30,.12,.13,.016,titaniumLight,0);
        sphere(rig,ankle,-3.50,.18,.33,.19,.48,graphite,24);
        addMesh(rig,new THREE.BoxGeometry(.54,.15,.60),graphite,ankle,-3.55,.30);
        plate(rig,[[side*.20,-3.39],[side*.42,-3.35],[side*.73,-3.43],[side*.81,-3.55],[side*.70,-3.65],[side*.30,-3.64],[side*.18,-3.54]],.08,.57,titaniumLight,.02);
        bolt(rig,side*.72,-3.54,.66,.014,amber);
      });
    }

    function buildDisplayRig() {
      // Barely visible presentation ring gives the sculpture a studio footing.
      torus(scene, 0, -3.70, 0, 0.98, 0.012, cyanDim, Math.PI / 2);
      var pad = addMesh(scene, new THREE.CylinderGeometry(0.82, 0.94, 0.055, 64),
        graphite, 0, -3.72, 0);
      pad.receiveShadow = true;
      torus(scene, 0, -3.705, 0, 0.85, 0.018, amber, Math.PI / 2);
    }

    function build() {
      scene = new THREE.Scene();
      scene.background = null;
      camera = new THREE.PerspectiveCamera(36, 440 / 540, 0.1, 40);
      camera.position.set(0, -0.66, 10.7);
      camera.lookAt(0, -0.66, 0);

      scene.add(new THREE.HemisphereLight(0xc5e5ee, 0x111923, 1.28));
      var key = new THREE.DirectionalLight(0xe4f0f3, 2.0);
      key.position.set(-3.5, 5.0, 6.0);
      scene.add(key);
      var fill = new THREE.DirectionalLight(0x6cc8dc, 1.25);
      fill.position.set(4.0, 1.3, 4.0);
      scene.add(fill);
      var rim = new THREE.DirectionalLight(0xd39a5a, 0.72);
      rim.position.set(1.2, 3.8, -3.5);
      scene.add(rim);
      var low = new THREE.PointLight(0x2288a0, 0.55, 8);
      low.position.set(-1.6, -1.2, 3.2);
      scene.add(low);

      rig = new THREE.Group();
      scene.add(rig);
      buildBackpack();
      buildTorso();
      buildLowerBody();
      buildNeck();
      buildHelmet();
      buildShoulderAndArm(-1);
      buildShoulderAndArm(1);
      buildDisplayRig();

      // Fine floating stage marks, intentionally low contrast.
      var halo = torus(scene, 0, 0.20, -0.85, 2.16, 0.006, cyanDim, 0);
      halo.rotation.x = 0.10;
      var upperHalo = torus(scene, 0, 0.31, -0.93, 2.25, 0.004, edgeMetal, 0);
      upperHalo.rotation.x = 0.10;

      renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
        preserveDrawingBuffer: false
      });
      renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 1.5));
      renderer.setSize(stage.clientWidth || 440, stage.clientHeight || 310, false);
      renderer.shadowMap.enabled = false;
      if ('outputEncoding' in renderer && THREE.sRGBEncoding !== undefined) {
        renderer.outputEncoding = THREE.sRGBEncoding;
      }
      if (THREE.ACESFilmicToneMapping !== undefined) {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
      }
      resize();
      renderer.render(scene, camera);
      stage.classList.add('jarvis-3d-ready');
      api.ready = true;
    }

    function resize() {
      if (!renderer || !camera) return;
      var width = Math.max(260, stage.clientWidth || 440);
      var height = Math.max(220, stage.clientHeight || 310);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    }

    function render(now) {
      if (disposed || document.hidden || !stageVisible) {
        animationId = 0;
        return;
      }
      animationId = root.requestAnimationFrame(render);
      if (now - lastFrame < 33) return;
      var dt = lastFrame ? Math.min((now - lastFrame) / 1000, 0.06) : 0.033;
      lastFrame = now;
      elapsed += dt;

      if (!reducedMotion) {
        rig.position.y = Math.sin(elapsed * 0.72) * 0.018;
        rig.rotation.y += (targetYaw + Math.sin(elapsed * 0.19) * 0.018 - rig.rotation.y) * 0.025;
        rig.rotation.x += (targetPitch - rig.rotation.x) * 0.025;
        if (head) head.rotation.y = Math.sin(elapsed * 0.28) * 0.018;
      }
      var response = pulseEnergy > 0.001 ? pulseEnergy : 0;
      pulseEnergy *= 0.91;
      var glow = 1.0 + activity * 0.24 + response * 0.75;
      corePowerMaterial.emissiveIntensity = 1.45 * glow;
      coreRings.forEach(function (ring, index) {
        ring.rotation.z += (index % 2 ? -1 : 1) * dt * (0.12 + activity * 0.08);
      });
      renderer.render(scene, camera);
    }

    try {
      build();
      if (root.ResizeObserver) {
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(stage);
      } else {
        root.addEventListener('resize', resize, { passive: true });
      }
      if (root.IntersectionObserver) {
        visibilityObserver = new root.IntersectionObserver(function (entries) {
          stageVisible = entries.some(function (entry) { return entry.isIntersecting; });
          if (stageVisible && !document.hidden && !animationId) {
            animationId = root.requestAnimationFrame(render);
          } else if (!stageVisible && animationId) {
            root.cancelAnimationFrame(animationId);
            animationId = 0;
            lastFrame = 0;
          }
        }, { rootMargin: '80px 0px' });
        visibilityObserver.observe(stage);
      }
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
          if (animationId) root.cancelAnimationFrame(animationId);
          animationId = 0;
          lastFrame = 0;
        } else if (!disposed && stageVisible && !animationId) {
          animationId = root.requestAnimationFrame(render);
        }
      });
      canvas.addEventListener('pointermove', function (event) {
        if (reducedMotion) return;
        var rect = canvas.getBoundingClientRect();
        var nx = (event.clientX - rect.left) / Math.max(rect.width, 1);
        var ny = (event.clientY - rect.top) / Math.max(rect.height, 1);
        targetYaw = -0.085 + (nx - 0.5) * 0.16;
        targetPitch = (0.5 - ny) * 0.045;
      }, { passive: true });
      canvas.addEventListener('pointerleave', function () {
        targetYaw = -0.085;
        targetPitch = 0.015;
      }, { passive: true });

      api.pulse = function () {
        pulseEnergy = 1.0;
        corePowerMaterial.emissiveIntensity = 3.2;
      };
      api.update = function (speaking, processing) {
        activity = speaking ? 1.0 : (processing ? 0.55 : 0);
      };
      api.dispose = function () {
        disposed = true;
        if (animationId) root.cancelAnimationFrame(animationId);
        if (resizeObserver) resizeObserver.disconnect();
        if (visibilityObserver) visibilityObserver.disconnect();
        if (renderer) renderer.dispose();
      };
      if (!document.hidden && stageVisible) animationId = root.requestAnimationFrame(render);
    } catch (error) {
      stage.classList.remove('jarvis-3d-ready');
      api.ready = false;
      if (renderer) renderer.dispose();
    }
  }

  function loadThreeAndInit(stage) {
    if (root.THREE && root.THREE.WebGLRenderer) {
      THREE = root.THREE;
      init();
      return;
    }
    var script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    script.async = true;
    script.dataset.jarvisThree = 'true';
    script.onload = function () { THREE = root.THREE; init(); };
    script.onerror = function () { stage.dataset.exosuitStatus = '2d-fallback'; };
    document.head.appendChild(script);
  }

  function boot() {
    var stage = document.getElementById('coreSceneStage');
    if (!stage) return;
    var started = false;
    function start() {
      if (started) return;
      started = true;
      loadThreeAndInit(stage);
    }
    if (root.IntersectionObserver) {
      var loaderObserver = new root.IntersectionObserver(function (entries) {
        if (entries.some(function (entry) { return entry.isIntersecting; })) {
          loaderObserver.disconnect();
          start();
        }
      }, { rootMargin: '260px 0px' });
      loaderObserver.observe(stage);
    } else start();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})(typeof window !== 'undefined' ? window : null);
