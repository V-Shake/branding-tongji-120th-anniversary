let font;
let primaryContours = [];
let secondaryContours = [];
let morphContours = [];

let animationMode = 'auto';
let autoModeButton;
let interactiveModeButton;

const primaryText = '同济大学';
const secondaryText = '建国120周年';
const holdDuration = 5000;
const morphDuration = 1800;
const cubicSubdivisionSteps = 12;

function preload() {
    font = loadFont('./assets/NotoSansCJKsc-Regular.otf');
}

function setup() {
    createCanvas(windowWidth, windowHeight);
    frameRate(60);
    rebuildMorphContours();
    createModeButtons();
}

function draw() {
    background(255);

    if (animationMode === 'auto') {
        drawAutoAnimation();
    } else if (animationMode === 'interactive') {
        drawInteractiveMode();
    }
}

function drawAutoAnimation() {
    if (font && !font.font) {
        drawFallbackMessage();
        return;
    }

    if (primaryContours.length === 0 || secondaryContours.length === 0) {
        drawFallbackMessage();
        return;
    }

    const phase = getAnimationPhase();
    const currentContours = getRenderableContours(phase);

    drawHandles(currentContours);
    drawGlyphOutline(currentContours);
    drawPathPoints(currentContours);
}

function drawInteractiveMode() {
    if (primaryContours.length === 0 || secondaryContours.length === 0) {
        drawFallbackMessage();
        return;
    }

    const influenceRadius = 150;
    const deformStrength = 25;
    const lineSpacing = height * 0.3;
    const primaryY = height / 2 - lineSpacing / 2;
    const secondaryY = primaryY + lineSpacing;

    const deformedPrimaryContours = deformContoursByMouse(primaryContours, primaryY, influenceRadius, deformStrength);
    const deformedSecondaryContours = deformContoursByMouse(secondaryContours, secondaryY, influenceRadius, deformStrength);

    drawGlyphOutline(deformedPrimaryContours.map(c => c.segments));
    drawGlyphOutline(deformedSecondaryContours.map(c => c.segments));
    drawHandles(deformedPrimaryContours.map(c => c.segments));
    drawHandles(deformedSecondaryContours.map(c => c.segments));
    drawPathPoints(deformedPrimaryContours.map(c => c.segments));
    drawPathPoints(deformedSecondaryContours.map(c => c.segments));

    push();
    fill(0, 150);
    textAlign(CENTER);
    textSize(12);
    text('Interactive Mode: Move mouse to deform', width / 2, height - 20);
    pop();
}

function deformContoursByMouse(contours, baselineY, influenceRadius, deformStrength) {
    const originalCentroidY = contours.length > 0 && contours[0].centroid ? contours[0].centroid.y : height / 2;
    const yOffset = baselineY - originalCentroidY;

    return contours.map((contour) => {
        const offsetSegments = contour.segments.map((segment) => ({
            ...segment,
            anchor: { x: segment.anchor.x, y: segment.anchor.y + yOffset },
            c1: segment.c1 ? { x: segment.c1.x, y: segment.c1.y + yOffset } : segment.c1,
            c2: segment.c2 ? { x: segment.c2.x, y: segment.c2.y + yOffset } : segment.c2,
            q: segment.q ? { x: segment.q.x, y: segment.q.y + yOffset } : segment.q,
            end: { x: segment.end.x, y: segment.end.y + yOffset }
        }));

        const deformedSegments = offsetSegments.map((segment) => {
            const distToMouse = calculateMouseInfluence({
                x: (segment.anchor.x + segment.end.x) / 2,
                y: (segment.anchor.y + segment.end.y) / 2
            }, influenceRadius);

            const influence = max(0, 1 - distToMouse / influenceRadius);
            const displacement = influence * deformStrength;

            return {
                type: segment.type || 'C',
                anchor: addDisplacementToPoint(segment.anchor, displacement),
                c1: segment.c1 ? addDisplacementToPoint(segment.c1, displacement) : segment.c1,
                c2: segment.c2 ? addDisplacementToPoint(segment.c2, displacement) : segment.c2,
                q: segment.q ? addDisplacementToPoint(segment.q, displacement) : segment.q,
                end: addDisplacementToPoint(segment.end, displacement)
            };
        });

        const points = getContourPolyline(deformedSegments);
        return {
            segments: deformedSegments,
            centroid: getContourCentroid(points),
            area: signedArea(points)
        };
    });
}

function calculateMouseInfluence(point, influenceRadius) {
    const dx = point.x - mouseX;
    const dy = point.y - mouseY;
    return sqrt(dx * dx + dy * dy);
}

function addDisplacementToPoint(point, displacement) {
    const angle = atan2(mouseY - point.y, mouseX - point.x);
    return {
        x: point.x + cos(angle) * displacement,
        y: point.y + sin(angle) * displacement
    };
}

function rebuildMorphContours() {
    if (!font || !font.font) {
        primaryContours = [];
        secondaryContours = [];
        morphContours = [];
        return;
    }

    primaryContours = buildTextContours(primaryText);
    secondaryContours = buildTextContours(secondaryText);

    morphContours = matchContourSets(primaryContours, secondaryContours);
}



function createModeButtons() {
    const buttonY = 20;
    const buttonSpacing = 160;
    const buttonX = width / 2 - buttonSpacing;

    autoModeButton = createButton('Auto Animation');
    autoModeButton.position(buttonX, buttonY);
    autoModeButton.style('padding', '8px 16px');
    autoModeButton.style('font-size', '14px');
    autoModeButton.style('cursor', 'pointer');
    autoModeButton.mousePressed(() => {
        animationMode = 'auto';
        updateButtonStyles();
    });

    interactiveModeButton = createButton('Interactive');
    interactiveModeButton.position(buttonX + buttonSpacing, buttonY);
    interactiveModeButton.style('padding', '8px 16px');
    interactiveModeButton.style('font-size', '14px');
    interactiveModeButton.style('cursor', 'pointer');
    interactiveModeButton.mousePressed(() => {
        animationMode = 'interactive';
        updateButtonStyles();
    });

    updateButtonStyles();
}

function updateButtonStyles() {
    if (animationMode === 'auto') {
        autoModeButton.style('background-color', '#4CAF50');
        autoModeButton.style('color', 'white');
        interactiveModeButton.style('background-color', '#ccc');
        interactiveModeButton.style('color', '#333');
    } else {
        autoModeButton.style('background-color', '#ccc');
        autoModeButton.style('color', '#333');
        interactiveModeButton.style('background-color', '#4CAF50');
        interactiveModeButton.style('color', 'white');
    }
}

function buildTextContours(textValue) {
    let fontSize = min(width * 0.62, height * 0.72);
    let measuredPath = font.font.getPath(textValue, 0, 0, fontSize);
    let bounds = measuredPath.getBoundingBox();
    const measuredWidth = max(bounds.x2 - bounds.x1, 1);
    const measuredHeight = max(bounds.y2 - bounds.y1, 1);
    const fitScale = min((width * 0.72) / measuredWidth, (height * 0.58) / measuredHeight);

    fontSize *= fitScale;
    measuredPath = font.font.getPath(textValue, 0, 0, fontSize);
    bounds = measuredPath.getBoundingBox();

    const offsetX = width / 2 - (bounds.x1 + bounds.x2) / 2;
    const offsetY = height / 2 - (bounds.y1 + bounds.y2) / 2;

    const alignedPath = font.font.getPath(textValue, offsetX, offsetY, fontSize);
    return pathCommandsToContours(alignedPath.commands);
}

function pathCommandsToContours(commands) {
    const contours = [];
    let contourSegments = [];
    let contourStart = null;
    let currentPoint = null;

    for (const command of commands) {
        if (command.type === 'M') {
            if (contourSegments.length > 0) {
                contours.push(finalizeContour(contourSegments));
            }

            contourStart = { x: command.x, y: command.y };
            currentPoint = contourStart;
            contourSegments = [];
            continue;
        }

        if (!currentPoint) {
            continue;
        }

        if (command.type === 'L') {
            const nextPoint = { x: command.x, y: command.y };
            contourSegments.push(lineToCubicSegment(currentPoint, nextPoint));
            currentPoint = nextPoint;
            continue;
        }

        if (command.type === 'Q') {
            const nextPoint = { x: command.x, y: command.y };
            contourSegments.push(quadraticToCubicSegment(currentPoint, command, nextPoint));
            currentPoint = nextPoint;
            continue;
        }

        if (command.type === 'C') {
            const nextPoint = { x: command.x, y: command.y };
            contourSegments.push({
                type: 'C',
                anchor: clonePoint(currentPoint),
                c1: { x: command.x1, y: command.y1 },
                c2: { x: command.x2, y: command.y2 },
                end: nextPoint
            });
            currentPoint = nextPoint;
            continue;
        }

        if (command.type === 'Z') {
            if (contourStart && distanceBetween(currentPoint, contourStart) > 0.01) {
                contourSegments.push(lineToCubicSegment(currentPoint, contourStart));
            }

            if (contourSegments.length > 0) {
                contours.push(finalizeContour(contourSegments));
            }

            contourSegments = [];
            currentPoint = null;
            contourStart = null;
        }
    }

    if (contourSegments.length > 0) {
        contours.push(finalizeContour(contourSegments));
    }

    return contours
        .filter((contour) => contour.segments.length > 0)
        .sort(compareContours);
}

function finalizeContour(segments) {
    const points = getContourPolyline(segments);

    return {
        segments,
        centroid: getContourCentroid(points),
        area: signedArea(points)
    };
}

function drawGlyphOutline(contours) {
    const context = drawingContext;
    context.save();
    context.beginPath();

    for (const contour of contours) {
        if (contour.length === 0) {
            continue;
        }

        context.moveTo(contour[0].anchor.x, contour[0].anchor.y);

        for (const segment of contour) {
            if (segment.type === 'L') {
                context.lineTo(segment.end.x, segment.end.y);
            } else if (segment.type === 'Q') {
                context.quadraticCurveTo(segment.q.x, segment.q.y, segment.end.x, segment.end.y);
            } else {
                context.bezierCurveTo(
                    segment.c1.x,
                    segment.c1.y,
                    segment.c2.x,
                    segment.c2.y,
                    segment.end.x,
                    segment.end.y
                );
            }
        }

        context.closePath();
    }

    context.strokeStyle = '#000000';
    context.lineWidth = 1.4;
    context.stroke();
    context.restore();
}

function drawHandles(contours) {
    stroke(0, 70);
    strokeWeight(0.8);

    for (const contour of contours) {
        for (const segment of contour) {
            if (segment.type === 'L') {
                continue;
            }

            if (segment.type === 'Q') {
                line(segment.anchor.x, segment.anchor.y, segment.q.x, segment.q.y);
                line(segment.end.x, segment.end.y, segment.q.x, segment.q.y);
                continue;
            }

            line(segment.anchor.x, segment.anchor.y, segment.c1.x, segment.c1.y);
            line(segment.end.x, segment.end.y, segment.c2.x, segment.c2.y);
        }
    }
}

function drawPathPoints(contours) {
    noStroke();
    fill(255);

    for (const contour of contours) {
        for (const segment of contour) {
            if (segment.type === 'Q') {
                stroke(0, 110);
                strokeWeight(1);
                circle(segment.q.x, segment.q.y, 6);
            } else if (segment.type !== 'L') {
                stroke(0, 110);
                strokeWeight(1);
                circle(segment.c1.x, segment.c1.y, 6);
                circle(segment.c2.x, segment.c2.y, 6);
            }

            stroke(0);
            strokeWeight(1.3);
            circle(segment.anchor.x, segment.anchor.y, 8);

            noStroke();
            fill(255);
        }
    }
}

function getAnimationPhase() {
    const segmentDuration = holdDuration + morphDuration;
    const cycleDuration = segmentDuration * 2;
    const cycleTime = millis() % cycleDuration;

    if (cycleTime < holdDuration) {
        return { fromWeight: 1, toWeight: 0 };
    }

    if (cycleTime < segmentDuration) {
        const progress = easeInOutCubic((cycleTime - holdDuration) / morphDuration);
        return { fromWeight: 1 - progress, toWeight: progress };
    }

    if (cycleTime < segmentDuration + holdDuration) {
        return { fromWeight: 0, toWeight: 1 };
    }

    const progress = easeInOutCubic((cycleTime - segmentDuration - holdDuration) / morphDuration);
    return { fromWeight: progress, toWeight: 1 - progress };
}

function getRenderableContours(phase) {
    if (phase.toWeight === 0) {
        return primaryContours.map((contour) => contour.segments);
    }

    if (phase.fromWeight === 0) {
        return secondaryContours.map((contour) => contour.segments);
    }

    return interpolateContours(phase.fromWeight, phase.toWeight);
}

function interpolateContours(fromWeight, toWeight) {
    return morphContours.map((contourPair) => {
        return contourPair.from.map((fromSegment, index) => {
            const toSegment = contourPair.to[index];
            return {
                type: 'C',
                anchor: blendPoint(fromSegment.anchor, toSegment.anchor, fromWeight, toWeight),
                c1: blendPoint(fromSegment.c1, toSegment.c1, fromWeight, toWeight),
                c2: blendPoint(fromSegment.c2, toSegment.c2, fromWeight, toWeight),
                end: blendPoint(fromSegment.end, toSegment.end, fromWeight, toWeight)
            };
        });
    });
}

function matchContourSets(sourceContours, targetContours) {
    const contourCount = max(sourceContours.length, targetContours.length);
    const matchedContours = [];

    for (let index = 0; index < contourCount; index += 1) {
        const sourceContour = sourceContours[index] || null;
        const targetContour = targetContours[index] || null;

        if (!sourceContour && !targetContour) {
            continue;
        }

        const pointCount = max(
            sourceContour ? sourceContour.segments.length : 0,
            targetContour ? targetContour.segments.length : 0,
            1
        );

        let sourcePoints = sourceContour
            ? normalizeContourSegments(sourceContour.segments, pointCount)
            : createCollapsedContour(targetContour.centroid, pointCount);
        let targetPoints = targetContour
            ? normalizeContourSegments(targetContour.segments, pointCount)
            : createCollapsedContour(sourceContour.centroid, pointCount);

        if (Math.sign(signedArea(getContourPolyline(sourcePoints))) !== Math.sign(signedArea(getContourPolyline(targetPoints)))) {
            targetPoints = reverseContourSegments(targetPoints);
        }

        targetPoints = rotateSegmentsToBestFit(sourcePoints, targetPoints);

        matchedContours.push({
            from: sourcePoints,
            to: targetPoints
        });
    }

    return matchedContours;
}

function normalizeContourSegments(segments, targetCount) {
    if (segments.length === targetCount) {
        return segments.map((segment) => cubicSegmentFromSegment(segment));
    }

    const subdivisionCounts = distributeSubdivisionCounts(segments, targetCount);
    const normalizedSegments = [];

    for (let index = 0; index < segments.length; index += 1) {
        normalizedSegments.push(...subdivideSegmentIntoPieces(segments[index], subdivisionCounts[index]));
    }

    return normalizedSegments;
}

function distributeSubdivisionCounts(segments, targetCount) {
    const counts = Array.from({ length: segments.length }, () => 1);
    const lengths = segments.map((segment) => approximateSegmentLength(segment));
    const totalLength = lengths.reduce((sum, value) => sum + value, 0) || segments.length;
    const remaining = targetCount - segments.length;

    if (remaining <= 0) {
        return counts;
    }

    const fractionalParts = [];
    let assigned = 0;

    for (let index = 0; index < lengths.length; index += 1) {
        const exactExtra = (lengths[index] / totalLength) * remaining;
        const baseExtra = floor(exactExtra);
        counts[index] += baseExtra;
        assigned += baseExtra;
        fractionalParts.push({ index, remainder: exactExtra - baseExtra });
    }

    fractionalParts.sort((partA, partB) => partB.remainder - partA.remainder);

    for (let index = 0; index < remaining - assigned; index += 1) {
        counts[fractionalParts[index].index] += 1;
    }

    return counts;
}

function subdivideSegmentIntoPieces(segment, pieceCount) {
    const pieces = [];
    let remainingSegment = cubicSegmentFromSegment(segment);

    for (let pieceIndex = pieceCount; pieceIndex > 1; pieceIndex -= 1) {
        const splitResult = splitCubicSegment(remainingSegment, 1 / pieceIndex);
        pieces.push(splitResult.left);
        remainingSegment = splitResult.right;
    }

    pieces.push(remainingSegment);
    return pieces;
}

function splitCubicSegment(segment, amount) {
    const p0 = clonePoint(segment.anchor);
    const p1 = clonePoint(segment.c1);
    const p2 = clonePoint(segment.c2);
    const p3 = clonePoint(segment.end);
    const p01 = lerpPoint(p0, p1, amount);
    const p12 = lerpPoint(p1, p2, amount);
    const p23 = lerpPoint(p2, p3, amount);
    const p012 = lerpPoint(p01, p12, amount);
    const p123 = lerpPoint(p12, p23, amount);
    const p0123 = lerpPoint(p012, p123, amount);

    return {
        left: {
            type: 'C',
            anchor: p0,
            c1: p01,
            c2: p012,
            end: p0123
        },
        right: {
            type: 'C',
            anchor: p0123,
            c1: p123,
            c2: p23,
            end: p3
        }
    };
}

function cubicSegmentFromSegment(segment) {
    if (segment.type === 'C') {
        return {
            type: 'C',
            anchor: clonePoint(segment.anchor),
            c1: clonePoint(segment.c1),
            c2: clonePoint(segment.c2),
            end: clonePoint(segment.end)
        };
    }

    if (segment.type === 'Q') {
        return {
            type: 'C',
            anchor: clonePoint(segment.anchor),
            c1: clonePoint(segment.c1),
            c2: clonePoint(segment.c2),
            end: clonePoint(segment.end)
        };
    }

    return {
        type: 'C',
        anchor: clonePoint(segment.anchor),
        c1: clonePoint(segment.c1),
        c2: clonePoint(segment.c2),
        end: clonePoint(segment.end)
    };
}

function getContourPolyline(segments) {
    if (segments.length === 0) {
        return [];
    }

    const points = [clonePoint(segments[0].anchor)];

    for (const segment of segments) {
        const cubicSegment = cubicSegmentFromSegment(segment);

        for (let step = 1; step <= cubicSubdivisionSteps; step += 1) {
            points.push(getCubicPoint(cubicSegment, step / cubicSubdivisionSteps));
        }
    }

    if (distanceBetween(points[0], points[points.length - 1]) < 0.01) {
        points.pop();
    }

    return points;
}

function lineToCubicSegment(startPoint, endPoint) {
    return {
        type: 'L',
        anchor: clonePoint(startPoint),
        c1: lerpPoint(startPoint, endPoint, 1 / 3),
        c2: lerpPoint(startPoint, endPoint, 2 / 3),
        end: clonePoint(endPoint)
    };
}

function quadraticToCubicSegment(startPoint, quadraticCommand, endPoint) {
    const controlPoint = { x: quadraticCommand.x1, y: quadraticCommand.y1 };

    return {
        type: 'Q',
        anchor: clonePoint(startPoint),
        q: clonePoint(controlPoint),
        c1: {
            x: startPoint.x + ((controlPoint.x - startPoint.x) * 2) / 3,
            y: startPoint.y + ((controlPoint.y - startPoint.y) * 2) / 3
        },
        c2: {
            x: endPoint.x + ((controlPoint.x - endPoint.x) * 2) / 3,
            y: endPoint.y + ((controlPoint.y - endPoint.y) * 2) / 3
        },
        end: clonePoint(endPoint)
    };
}

function approximateSegmentLength(segment) {
    let lengthSum = 0;
    let previousPoint = clonePoint(segment.anchor);
    const cubicSegment = cubicSegmentFromSegment(segment);

    for (let step = 1; step <= cubicSubdivisionSteps; step += 1) {
        const currentPoint = getCubicPoint(cubicSegment, step / cubicSubdivisionSteps);
        lengthSum += distanceBetween(previousPoint, currentPoint);
        previousPoint = currentPoint;
    }

    return lengthSum;
}

function rotateSegmentsToBestFit(referenceSegments, candidateSegments) {
    let bestShift = 0;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (let shift = 0; shift < candidateSegments.length; shift += 1) {
        let totalDistance = 0;

        for (let index = 0; index < referenceSegments.length; index += 1) {
            const reference = referenceSegments[index].anchor;
            const candidate = candidateSegments[(index + shift) % candidateSegments.length].anchor;
            const dx = reference.x - candidate.x;
            const dy = reference.y - candidate.y;
            totalDistance += dx * dx + dy * dy;
        }

        if (totalDistance < bestDistance) {
            bestDistance = totalDistance;
            bestShift = shift;
        }
    }

    return rotateContourSegments(candidateSegments, bestShift);
}

function reverseContourSegments(segments) {
    const reversedSegments = [];

    for (let index = segments.length - 1; index >= 0; index -= 1) {
        const segment = cubicSegmentFromSegment(segments[index]);
        reversedSegments.push({
            type: 'C',
            anchor: clonePoint(segment.end),
            c1: clonePoint(segment.c2),
            c2: clonePoint(segment.c1),
            end: clonePoint(segment.anchor)
        });
    }

    return reversedSegments;
}

function rotateContourSegments(segments, shift) {
    return segments.map((_, index) => cubicSegmentFromSegment(segments[(index + shift) % segments.length]));
}

function getClosedPolylineLength(points) {
    let lengthSum = 0;

    for (let index = 0; index < points.length; index += 1) {
        lengthSum += distanceBetween(points[index], points[(index + 1) % points.length]);
    }

    return lengthSum;
}

function getContourCentroid(points) {
    let xSum = 0;
    let ySum = 0;

    for (const pointData of points) {
        xSum += pointData.x;
        ySum += pointData.y;
    }

    return {
        x: xSum / points.length,
        y: ySum / points.length
    };
}

function signedArea(points) {
    let areaSum = 0;

    for (let index = 0; index < points.length; index += 1) {
        const current = points[index];
        const next = points[(index + 1) % points.length];
        areaSum += current.x * next.y - next.x * current.y;
    }

    return areaSum * 0.5;
}

function compareContours(contourA, contourB) {
    if (abs(contourA.centroid.x - contourB.centroid.x) > 1) {
        return contourA.centroid.x - contourB.centroid.x;
    }

    if (abs(contourA.centroid.y - contourB.centroid.y) > 1) {
        return contourA.centroid.y - contourB.centroid.y;
    }

    return abs(contourB.area) - abs(contourA.area);
}

function createCollapsedContour(centerPoint, pointCount) {
    return Array.from({ length: pointCount }, () => ({
        type: 'C',
        anchor: clonePoint(centerPoint),
        c1: clonePoint(centerPoint),
        c2: clonePoint(centerPoint),
        end: clonePoint(centerPoint)
    }));
}

function getCubicPoint(segment, amount) {
    const inverse = 1 - amount;

    return {
        x:
            inverse * inverse * inverse * segment.anchor.x +
            3 * inverse * inverse * amount * segment.c1.x +
            3 * inverse * amount * amount * segment.c2.x +
            amount * amount * amount * segment.end.x,
        y:
            inverse * inverse * inverse * segment.anchor.y +
            3 * inverse * inverse * amount * segment.c1.y +
            3 * inverse * amount * amount * segment.c2.y +
            amount * amount * amount * segment.end.y
    };
}

function lerpPoint(pointA, pointB, amount) {
    return {
        x: lerp(pointA.x, pointB.x, amount),
        y: lerp(pointA.y, pointB.y, amount)
    };
}

function blendPoint(pointA, pointB, weightA, weightB) {
    return {
        x: pointA.x * weightA + pointB.x * weightB,
        y: pointA.y * weightA + pointB.y * weightB
    };
}

function distanceBetween(pointA, pointB) {
    return dist(pointA.x, pointA.y, pointB.x, pointB.y);
}

function clonePoint(pointData) {
    return { x: pointData.x, y: pointData.y };
}

function easeInOutCubic(amount) {
    if (amount < 0.5) {
        return 4 * amount * amount * amount;
    }

    return 1 - pow(-2 * amount + 2, 3) / 2;
}

function drawFallbackMessage() {
    fill(0);
    noStroke();
    textAlign(CENTER, CENTER);
    textSize(20);
    text('Font failed to load.', width / 2, height / 2);
}

function windowResized() {
    resizeCanvas(windowWidth, windowHeight);
    rebuildMorphContours();

    const buttonY = 20;
    const buttonSpacing = 160;
    const buttonX = width / 2 - buttonSpacing;
    autoModeButton.position(buttonX, buttonY);
    interactiveModeButton.position(buttonX + buttonSpacing, buttonY);
}
