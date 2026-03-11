let font;
let glyphPath = null;
let anchorPoints = [];
let controlPoints = [];
let handleLines = [];
const displayText = '同济大学';

function preload() {
    font = loadFont('./assets/NotoSansCJKsc-Regular.otf');
}

function setup() {
    createCanvas(windowWidth, windowHeight);
    noLoop();
    regeneratePath();
}

function draw() {
    background(255);

    if (!glyphPath) {
        drawFallbackMessage();
        return;
    }

    drawHandles();
    drawGlyphOutline();
    drawPathPoints();
}

function regeneratePath() {
    if (!font || !font.font) {
        glyphPath = null;
        redraw();
        return;
    }

    let fontSize = min(width * 0.62, height * 0.72);
    let measuredPath = font.font.getPath(displayText, 0, 0, fontSize);
    let bounds = measuredPath.getBoundingBox();
    const measuredWidth = max(bounds.x2 - bounds.x1, 1);
    const measuredHeight = max(bounds.y2 - bounds.y1, 1);
    const fitScale = min((width * 0.72) / measuredWidth, (height * 0.58) / measuredHeight);

    fontSize *= fitScale;
    measuredPath = font.font.getPath(displayText, 0, 0, fontSize);
    bounds = measuredPath.getBoundingBox();

    const offsetX = width / 2 - (bounds.x1 + bounds.x2) / 2;
    const offsetY = height / 2 - (bounds.y1 + bounds.y2) / 2;

    glyphPath = font.font.getPath(displayText, offsetX, offsetY, fontSize);
    extractPathData(glyphPath.commands);
    redraw();
}

function extractPathData(commands) {
    anchorPoints = [];
    controlPoints = [];
    handleLines = [];

    let previousAnchor = null;
    let contourStart = null;

    for (const command of commands) {
        if (command.type === 'M') {
            const pointData = { x: command.x, y: command.y };
            anchorPoints.push(pointData);
            previousAnchor = pointData;
            contourStart = pointData;
            continue;
        }

        if (command.type === 'L') {
            const pointData = { x: command.x, y: command.y };
            anchorPoints.push(pointData);
            previousAnchor = pointData;
            continue;
        }

        if (command.type === 'Q') {
            const control = { x: command.x1, y: command.y1 };
            const anchor = { x: command.x, y: command.y };

            controlPoints.push(control);
            anchorPoints.push(anchor);
            handleLines.push({ from: previousAnchor, to: control });
            handleLines.push({ from: anchor, to: control });
            previousAnchor = anchor;
            continue;
        }

        if (command.type === 'C') {
            const controlA = { x: command.x1, y: command.y1 };
            const controlB = { x: command.x2, y: command.y2 };
            const anchor = { x: command.x, y: command.y };

            controlPoints.push(controlA, controlB);
            anchorPoints.push(anchor);
            handleLines.push({ from: previousAnchor, to: controlA });
            handleLines.push({ from: anchor, to: controlB });
            previousAnchor = anchor;
            continue;
        }

        if (command.type === 'Z' && contourStart) {
            previousAnchor = contourStart;
        }
    }
}

function drawGlyphOutline() {
    const context = drawingContext;
    context.save();
    context.beginPath();

    for (const command of glyphPath.commands) {
        if (command.type === 'M') {
            context.moveTo(command.x, command.y);
        } else if (command.type === 'L') {
            context.lineTo(command.x, command.y);
        } else if (command.type === 'Q') {
            context.quadraticCurveTo(command.x1, command.y1, command.x, command.y);
        } else if (command.type === 'C') {
            context.bezierCurveTo(command.x1, command.y1, command.x2, command.y2, command.x, command.y);
        } else if (command.type === 'Z') {
            context.closePath();
        }
    }

    context.strokeStyle = '#000000';
    context.lineWidth = 1.4;
    context.stroke();
    context.restore();
}

function drawHandles() {
    stroke(0, 70);
    strokeWeight(0.8);

    for (const handle of handleLines) {
        if (!handle.from || !handle.to) {
            continue;
        }

        line(handle.from.x, handle.from.y, handle.to.x, handle.to.y);
    }
}

function drawPathPoints() {
    noStroke();
    fill(255);

    for (const pointData of controlPoints) {
        stroke(0, 110);
        strokeWeight(1);
        circle(pointData.x, pointData.y, 6);
        noStroke();
        fill(255);
    }

    for (const pointData of anchorPoints) {
        stroke(0);
        strokeWeight(1.3);
        circle(pointData.x, pointData.y, 8);
        noStroke();
        fill(255);
    }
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
    regeneratePath();
}
