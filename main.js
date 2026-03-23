let font;
let primaryContours = [];
let secondaryContours = [];
let morphContours = [];

let animationMode = 'auto';
let autoModeButton;
let interactiveModeButton;
let penModeButton;

// Pen gesture mode state
let penVideoElement = null;
let penHandsModel = null;
let penCameraInstance = null;
let penModeActive = false;
let penCursorX = -1;
let penCursorY = -1;
let penHandVisible = false;
let penIsPinching = false;
let penPinchPrevState = false;
let penPlacedPoints = [];
let penSegmentProgresses = [];
let penPinchLastTime = -1000;
const PEN_PINCH_COOLDOWN_MS = 800;

const primaryText = '同济大学';
const secondaryText = '建校120周年';
const holdDuration = 5000;
const morphDuration = 1800;
const cubicSubdivisionSteps = 12;
const tongjiHistoricalEvents = [
    '1907 德文医学堂',
    '1912 同济德文医工学堂',
    '1917 4月 同济医工学校',
    '1923 4月 同济大学',
    '1927 8月 国立同济大学',
    '1937 9月 迁浙江金华',
    '1937 11月 迁江西赣州、吉安',
    '1938 7月 迁广西贺县八步镇',
    '1938 冬 迁云南昆明',
    '1940 10月 迁四川宜宾李庄',
    '1946 4月 迁回上海',
    '1949 5月27日 上海解放，6月25日市军管会接管同济大学',
    '1949 9月 文学院和法学院并入复旦大学',
    '1949 10月 新中国成立后，为高教部直属院校',
    '1951 理学院生物系并入华东师范大学',
    '1951 医学院迁往湖北武汉，现为武汉同济医科大学',
    '1951 工学院测量系迁往湖北武汉，现为武汉测绘科技大学',
    '1952 工学院机械系、电机系、造船系并入上海交通大学',
    '1952 上海交大、复旦、圣约翰等11所高校的土建系、科、组并入',
    '1954 恢复研究生教育',
    '1954 由高教部划归城建部和建工部双重领导',
    '1958 改由建工部领导',
    '1960 6月 被列为建工部重点高校',
    '1960 10月 被列为高教部重点工科院校',
    '1966 重新划归高教部领导',
    '1979 经国务院同意，恢复对德联系，成为中德科技、文化交流的窗口',
    '1995 10月 国家教委和上海市人民政府正式宣布共建同济大学',
    '1996 7月 原上海建材工业学院和上海城建学院并入',
    '2000 4月 原上海铁道大学与同济大学合并',
    '2002 列入"985工程"重点建设高校',
    '2003 上海航空工业学校划归同济大学管理',
    '2004 列为中组部直管高校',
    '2007 建校100周年',
    '2010 教育部与上海市继续共建',
    '2017 入选“双一流”建设A类高校',
    '2022 入选第二轮“双一流”建设高校',
    '2027 同济大学建校120周年'
];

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
    } else if (animationMode === 'pen') {
        drawPenMode();
        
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
    const buttonSpacing = 155;
    const buttonX = width / 2 - buttonSpacing;

    autoModeButton = createButton('Auto Animation');
    autoModeButton.position(buttonX, buttonY);
    autoModeButton.style('padding', '8px 16px');
    autoModeButton.style('font-size', '14px');
    autoModeButton.style('cursor', 'pointer');
    autoModeButton.mousePressed(() => {
        stopPenCamera();
        animationMode = 'auto';
        updateButtonStyles();
    });

    interactiveModeButton = createButton('Interactive');
    interactiveModeButton.position(buttonX + buttonSpacing, buttonY);
    interactiveModeButton.style('padding', '8px 16px');
    interactiveModeButton.style('font-size', '14px');
    interactiveModeButton.style('cursor', 'pointer');
    interactiveModeButton.mousePressed(() => {
        stopPenCamera();
        animationMode = 'interactive';
        updateButtonStyles();
    });

    penModeButton = createButton('Pen Tool');
    penModeButton.position(buttonX + buttonSpacing * 2, buttonY);
    penModeButton.style('padding', '8px 16px');
    penModeButton.style('font-size', '14px');
    penModeButton.style('cursor', 'pointer');
    penModeButton.mousePressed(() => {
        animationMode = 'pen';
        updateButtonStyles();
        startPenCamera();
    });

    updateButtonStyles();
}

function updateButtonStyles() {
    const active = '#4CAF50';
    const inactive = '#ccc';
    const activeText = 'white';
    const inactiveText = '#333';

    autoModeButton.style('background-color', animationMode === 'auto' ? active : inactive);
    autoModeButton.style('color', animationMode === 'auto' ? activeText : inactiveText);
    interactiveModeButton.style('background-color', animationMode === 'interactive' ? active : inactive);
    interactiveModeButton.style('color', animationMode === 'interactive' ? activeText : inactiveText);
    penModeButton.style('background-color', animationMode === 'pen' ? active : inactive);
    penModeButton.style('color', animationMode === 'pen' ? activeText : inactiveText);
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

// ─── PEN TOOL MODE ───────────────────────────────────────────────────────────

function startPenCamera() {
    if (penModeActive) return;
    penModeActive = true;
    penPlacedPoints = [];
    penSegmentProgresses = [];
    penHandVisible = false;
    penIsPinching = false;
    penPinchPrevState = false;

    penVideoElement = document.createElement('video');
    penVideoElement.style.cssText = 'position:fixed;top:-300px;left:-300px;width:1px;height:1px;';
    document.body.appendChild(penVideoElement);

    if (typeof Hands === 'undefined') {
        console.warn('MediaPipe Hands not loaded — check CDN scripts in index.html');
        return;
    }

    penHandsModel = new Hands({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
    });

    penHandsModel.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.7,
        minTrackingConfidence: 0.5
    });

    penHandsModel.onResults(onHandResults);

    if (typeof Camera === 'undefined') {
        console.warn('MediaPipe Camera utils not loaded — check CDN scripts in index.html');
        return;
    }

    penCameraInstance = new Camera(penVideoElement, {
        onFrame: async () => {
            if (penHandsModel && penModeActive) {
                await penHandsModel.send({ image: penVideoElement });
            }
        },
        width: 640,
        height: 480
    });

    penCameraInstance.start();
}

function stopPenCamera() {
    if (!penModeActive) return;
    penModeActive = false;

    if (penCameraInstance) {
        try { penCameraInstance.stop(); } catch (e) {}
        penCameraInstance = null;
    }

    if (penHandsModel) {
        try { penHandsModel.close(); } catch (e) {}
        penHandsModel = null;
    }

    if (penVideoElement) {
        penVideoElement.remove();
        penVideoElement = null;
    }

    penHandVisible = false;
}

function onHandResults(results) {
    penHandVisible = false;
    penIsPinching = false;

    if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
        return;
    }

    const lm = results.multiHandLandmarks[0];

    // Index fingertip = landmark 8, mirrored on x axis (selfie view)
    penCursorX = (1 - lm[8].x) * width;
    penCursorY = lm[8].y * height;
    penHandVisible = true;

    // Pinch = thumb tip (4) close to index tip (8)
    const tx = (1 - lm[4].x) * width;
    const ty = lm[4].y * height;
    const dx = tx - penCursorX;
    const dy = ty - penCursorY;
    penIsPinching = Math.sqrt(dx * dx + dy * dy) < 40;
}

function drawPenMode() {
    // Animate segment draw-on progresses
    for (let i = 0; i < penSegmentProgresses.length; i++) {
        if (penSegmentProgresses[i] < 1) {
            penSegmentProgresses[i] = Math.min(1, penSegmentProgresses[i] + 0.045);
        }
    }

    // Detect pinch rising edge with cooldown
    const now = millis();
    if (penIsPinching && !penPinchPrevState && penHandVisible &&
        (now - penPinchLastTime) > PEN_PINCH_COOLDOWN_MS) {
        placePenPoint(penCursorX, penCursorY);
        penPinchLastTime = now;
    }
    penPinchPrevState = penIsPinching;

    // Camera preview
    drawPenCameraPreview();

    // Placed path
    drawPenPath();

    // Dashed preview line from last point to cursor
    if (penHandVisible && penPlacedPoints.length > 0) {
        drawPenPreviewLine();
    }

    // Anchor point dots
    drawPenAnchors();

    // Pen-tool cursor
    if (penHandVisible) {
        drawPenCursor(penCursorX, penCursorY, penIsPinching);
    } else {
        push();
        fill(0, 120);
        noStroke();
        textAlign(CENTER, CENTER);
        textSize(15);
        text('✋  Raise your hand — point your index finger toward the camera', width / 2, height / 2);
        pop();
    }

    // Status bar
    push();
    noStroke();
    fill(0, 130);
    textAlign(CENTER);
    textSize(11);
    if (penHandVisible) {
        const hint = penIsPinching
            ? 'Pinching — release to place point'
            : `${penPlacedPoints.length} point(s) — Pinch index + thumb to place  |  Space / C to clear`;
        text(hint, width / 2, height - 20);
    } else {
        text('Camera active — Show your hand to start drawing', width / 2, height - 20);
    }
    pop();
}

function placePenPoint(x, y) {
    penPlacedPoints.push({ x, y });
    if (penPlacedPoints.length >= 2) {
        penSegmentProgresses.push(0);
    }
}

function drawPenPath() {
    if (penPlacedPoints.length < 2) return;

    for (let i = 0; i < penPlacedPoints.length - 1; i++) {
        const prog = i < penSegmentProgresses.length ? penSegmentProgresses[i] : 1;
        if (prog <= 0) continue;

        const { cp1, cp2 } = getPenCatmullRomCP(penPlacedPoints, i);
        drawPenBezierAnimated(penPlacedPoints[i], cp1, cp2, penPlacedPoints[i + 1], prog);
    }
}

function getPenCatmullRomCP(pts, i) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];

    return {
        cp1: { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 },
        cp2: { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 }
    };
}

function drawPenBezierAnimated(p0, cp1, cp2, p3, progress) {
    const ctx = drawingContext;
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';

    const steps = Math.max(3, Math.ceil(progress * 60));
    ctx.moveTo(p0.x, p0.y);

    for (let s = 1; s <= steps; s++) {
        const t = (s / steps) * progress;
        const inv = 1 - t;
        ctx.lineTo(
            inv*inv*inv*p0.x + 3*inv*inv*t*cp1.x + 3*inv*t*t*cp2.x + t*t*t*p3.x,
            inv*inv*inv*p0.y + 3*inv*inv*t*cp1.y + 3*inv*t*t*cp2.y + t*t*t*p3.y
        );
    }

    ctx.stroke();
    ctx.restore();

    // Control handles fade in once segment is nearly drawn
    if (progress > 0.85) {
        const alpha = Math.floor(map(progress, 0.85, 1, 0, 55));
        push();
        stroke(0, alpha);
        strokeWeight(0.8);
        line(p0.x, p0.y, cp1.x, cp1.y);
        line(p3.x, p3.y, cp2.x, cp2.y);
        noFill();
        stroke(0, alpha);
        circle(cp1.x, cp1.y, 5);
        circle(cp2.x, cp2.y, 5);
        pop();
    }
}

function drawPenPreviewLine() {
    const last = penPlacedPoints[penPlacedPoints.length - 1];
    const ex = penCursorX;
    const ey = penCursorY;
    const totalLen = Math.sqrt((ex - last.x) ** 2 + (ey - last.y) ** 2);
    if (totalLen < 2) return;

    const dashLen = 8;
    const gapLen = 6;
    const period = dashLen + gapLen;
    const ux = (ex - last.x) / totalLen;
    const uy = (ey - last.y) / totalLen;
    const count = Math.floor(totalLen / period);

    push();
    stroke(0, 110);
    strokeWeight(1);

    for (let d = 0; d < count; d++) {
        const t0 = d * period;
        const t1 = t0 + dashLen;
        line(last.x + ux * t0, last.y + uy * t0, last.x + ux * t1, last.y + uy * t1);
    }

    // Hollow circle at potential next point
    noFill();
    stroke(0, 130);
    strokeWeight(1);
    circle(ex, ey, 16);
    pop();
}

function drawPenAnchors() {
    for (let index = 0; index < penPlacedPoints.length; index += 1) {
        const pt = penPlacedPoints[index];
        push();
        fill(255);
        stroke(0);
        strokeWeight(1.5);
        circle(pt.x, pt.y, 10);
        noStroke();
        fill(0);
        circle(pt.x, pt.y, 3);
        pop();

        const eventText = getHistoricalEventByPointIndex(index);
        if (eventText) {
            drawAnchorEventLabel(pt, index, eventText);
        }
    }
}

function getHistoricalEventByPointIndex(index) {
    if (index < 0 || index >= tongjiHistoricalEvents.length) {
        return '';
    }

    return tongjiHistoricalEvents[index];
}

function drawAnchorEventLabel(point, index, eventText) {
    push();
    textAlign(LEFT, CENTER);
    textSize(12);

    const label = `${index + 1}. ${eventText}`;
    const paddingX = 8;
    const labelHeight = 24;
    const labelWidth = textWidth(label) + paddingX * 2;
    const preferredX = point.x + 14;
    const preferredY = point.y - 20;
    const boxX = constrain(preferredX, 10, width - labelWidth - 10);
    const boxY = constrain(preferredY, 10, height - labelHeight - 10);

    stroke(0, 80);
    strokeWeight(1);
    line(point.x, point.y, boxX, boxY + labelHeight / 2);

    fill(255, 242);
    stroke(0, 70);
    strokeWeight(1);
    rect(boxX, boxY, labelWidth, labelHeight, 6);

    noStroke();
    fill(0);
    text(label, boxX + paddingX, boxY + labelHeight / 2 + 0.5);
    pop();
}

function drawPenCursor(x, y, pinching) {
    push();
    translate(x, y);

    // White shadow for legibility
    stroke(255, 180);
    strokeWeight(3);
    line(0, 0, -18, -18);
    fill(255, 180);
    noStroke();
    triangle(0, 0, -7, -2, -2, -7);

    // Pen shaft
    stroke(0);
    strokeWeight(1.5);
    line(0, 0, -18, -18);

    // Nib
    fill(20);
    noStroke();
    triangle(0, 0, -7, -2, -2, -7);

    // Handle cap
    push();
    translate(-21, -21);
    rotate(-PI / 4);
    fill(210);
    stroke(0);
    strokeWeight(1);
    rectMode(CENTER);
    rect(0, 0, 8, 11, 2);
    pop();

    // Pinch indicator (green dot with +)
    if (pinching) {
        noStroke();
        fill(40, 200, 90);
        circle(10, -10, 14);
        fill(255);
        textAlign(CENTER, CENTER);
        textSize(9);
        noStroke();
        text('+', 10, -10);
    }

    pop();
}

function drawPenCameraPreview() {
    if (!penVideoElement || penVideoElement.readyState < 2) return;

    const vw = 160;
    const vh = 120;
    const vx = width - vw - 12;
    const vy = 52;

    const ctx = drawingContext;
    ctx.save();

    // Clip to rectangle
    ctx.beginPath();
    ctx.rect(vx, vy, vw, vh);
    ctx.clip();

    // Draw video mirrored
    ctx.translate(vx + vw, vy);
    ctx.scale(-1, 1);
    ctx.drawImage(penVideoElement, 0, 0, vw, vh);

    ctx.restore();

    // Border
    ctx.save();
    ctx.strokeStyle = penIsPinching ? '#00c853' : 'rgba(0,0,0,0.35)';
    ctx.lineWidth = penIsPinching ? 2.5 : 1;
    ctx.strokeRect(vx, vy, vw, vh);
    ctx.restore();

    // Fingertip dot on preview (mirrored x maps naturally)
    if (penHandVisible) {
        push();
        noStroke();
        fill(255, 60, 60, 200);
        const dotX = vx + (penCursorX / width) * vw;
        const dotY = vy + (penCursorY / height) * vh;
        circle(dotX, dotY, 8);
        pop();
    }

    // Label
    push();
    fill(0, 150);
    noStroke();
    textAlign(LEFT);
    textSize(9);
    text('camera', vx + 4, vy + vh - 4);
    pop();
}

// ─────────────────────────────────────────────────────────────────────────────

function windowResized() {
    resizeCanvas(windowWidth, windowHeight);
    rebuildMorphContours();

    const buttonY = 20;
    const buttonSpacing = 155;
    const buttonX = width / 2 - buttonSpacing;
    autoModeButton.position(buttonX, buttonY);
    interactiveModeButton.position(buttonX + buttonSpacing, buttonY);
    penModeButton.position(buttonX + buttonSpacing * 2, buttonY);
}

function keyPressed() {
    if (animationMode === 'pen' && (key === ' ' || key === 'c' || key === 'C')) {
        penPlacedPoints = [];
        penSegmentProgresses = [];
    }
}
