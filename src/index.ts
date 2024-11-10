const canvas = document.getElementById("canvas") as HTMLCanvasElement;
const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;

let currentMode = "drawRect";
let objects = {
  rectangles: {},
  arrows: {},
  texts: {},
};

let startX, startY;
let endX, endY;
let isDragging = false;
let isSelecting = false;
let selectedObjects = [];
let isTyping = false;
let typingX, typingY;
let typedText = "";
let typingInterval;

const toolbar = document.getElementById("toolbar");
toolbar.addEventListener("click", (e) => {
  if (e.target.tagName === "BUTTON") {
    currentMode = e.target.id;
    console.log("currentMode", e.target.id);
    if (currentMode === "deleteObject") {
      deleteSelectedObjects();
    } else {
      selectedObjects = [];
      isTyping = false;
      clearInterval(typingInterval);
    }
    redrawCanvas();
  }
});

document.getElementById("exportJSON").addEventListener("click", exportToJSON);
document.getElementById("importJSON").addEventListener("click", () => {
  document.getElementById("fileInput").click();
});
document.getElementById("fileInput").addEventListener("change", importFromJSON);
canvas.addEventListener("mousedown", (e) => {
  const { offsetX, offsetY } = e;
  startX = offsetX;
  startY = offsetY;

  if (currentMode === "selectObject") {
    const clickedOnSelected = selectedObjects.some((obj) => {
      if (obj.type === "rectangle") {
        const rect = objects.rectangles[obj.id];
        return hitTestRectangle(offsetX, offsetY, rect);
      } else if (obj.type === "arrow") {
        const arrow = objects.arrows[obj.id];
        return hitTestLine(
          offsetX,
          offsetY,
          arrow.startX,
          arrow.startY,
          arrow.endX,
          arrow.endY,
        );
      } else if (obj.type === "text") {
        const text = objects.texts[obj.id];
        const textWidth = ctx.measureText(text.text).width;
        const textHeight = 20;
        return hitTestRectangle(offsetX, offsetY, {
          x: text.x,
          y: text.y - 10,
          width: textWidth,
          height: textHeight,
        });
      }
      return false;
    });

    if (clickedOnSelected) {
      isDragging = true;
    } else {
      isSelecting = true;
      endX = startX;
      endY = startY;
    }
  } else if (currentMode === "addText") {
    isTyping = true;
    typingX = offsetX;
    typingY = offsetY;
    typedText = "";
    clearInterval(typingInterval);
    typingInterval = setInterval(() => {
      redrawCanvas(true);
    }, 500);
    redrawCanvas(true);
  } else {
    isDragging = true;
  }
});

window.addEventListener("keydown", (e) => {
  if (isTyping) {
    if (e.key === "Backspace") {
      typedText = typedText.slice(0, -1);
    } else if (e.key.length === 1) {
      typedText += e.key;
    } else if (e.key === "Enter") {
      finishTyping();
    }
    redrawCanvas(true);
  }
});

function exportToJSON() {
  const dataStr = JSON.stringify(objects, null, 2);
  const dataUri =
    "data:application/json;charset=utf-8," + encodeURIComponent(dataStr);

  const exportFileDefaultName = "canvas-data.json";

  const linkElement = document.createElement("a");
  linkElement.setAttribute("href", dataUri);
  linkElement.setAttribute("download", exportFileDefaultName);
  linkElement.click();
}

function importFromJSON(event) {
  const file = event.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        const importedObjects = JSON.parse(e.target.result);
        objects = importedObjects;
        selectedObjects = [];
        redrawCanvas();
      } catch (error) {
        console.error("Error parsing JSON:", error);
        alert("Error importing JSON file");
      }
    };
    reader.readAsText(file);
  }
  // Reset file input so the same file can be imported again
  event.target.value = "";
}

function finishTyping() {
  if (typedText) {
    const id = crypto.randomUUID();
    objects.texts[id] = {
      id,
      x: typingX,
      y: typingY,
      text: typedText,
    };
  }
  isTyping = false;
  clearInterval(typingInterval);
  redrawCanvas();
}

canvas.addEventListener("mousemove", (e) => {
  const { offsetX, offsetY } = e;
  if (isDragging) {
    if (currentMode === "selectObject" && selectedObjects.length > 0) {
      const dx = offsetX - startX;
      const dy = offsetY - startY;
      moveSelectedObjects(dx, dy);
      startX = offsetX;
      startY = offsetY;
      redrawCanvas();
    } else if (currentMode === "drawRect") {
      redrawCanvas();
      ctx.strokeRect(startX, startY, offsetX - startX, offsetY - startY);
    } else if (currentMode === "drawArrow") {
      redrawCanvas();
      drawArrow(startX, startY, offsetX, offsetY);
    }
  } else if (isSelecting) {
    endX = offsetX;
    endY = offsetY;
    redrawCanvas(true);
  }
});

canvas.addEventListener("mouseup", (e) => {
  if (isDragging && currentMode !== "selectObject") {
    const id = crypto.randomUUID();
    if (currentMode === "drawRect") {
      objects.rectangles[id] = {
        id,
        x: startX,
        y: startY,
        width: e.offsetX - startX,
        height: e.offsetY - startY,
        text: "",
      };
    } else if (currentMode === "drawArrow") {
      objects.arrows[id] = {
        id,
        startX,
        startY,
        endX: e.offsetX,
        endY: e.offsetY,
        text: "",
      };
    }
  } else if (isSelecting) {
    selectObjectsInRect(startX, startY, e.offsetX, e.offsetY);
  }
  isDragging = false;
  isSelecting = false;
  redrawCanvas();
});

function moveSelectedObjects(dx, dy) {
  selectedObjects.forEach((obj) => {
    const { type, id } = obj;
    if (type === "rectangle") {
      objects.rectangles[id].x += dx;
      objects.rectangles[id].y += dy;
    } else if (type === "arrow") {
      objects.arrows[id].startX += dx;
      objects.arrows[id].startY += dy;
      objects.arrows[id].endX += dx;
      objects.arrows[id].endY += dy;
    } else if (type === "text") {
      objects.texts[id].x += dx;
      objects.texts[id].y += dy;
    }
  });
}

function selectObjectsInRect(x1, y1, x2, y2) {
  const rect = createNormalizedRect(x1, y1, x2, y2);
  selectedObjects = [];

  Object.entries(objects.rectangles).forEach(([id, rectangle]) => {
    if (rectangleIntersectsRect(rectangle, rect)) {
      selectedObjects.push({ type: "rectangle", id });
    }
  });

  Object.entries(objects.arrows).forEach(([id, arrow]) => {
    const arrowRect = {
      x: Math.min(arrow.startX, arrow.endX),
      y: Math.min(arrow.startY, arrow.endY),
      width: Math.abs(arrow.endX - arrow.startX),
      height: Math.abs(arrow.endY - arrow.startY),
    };
    if (rectangleIntersectsRect(arrowRect, rect)) {
      selectedObjects.push({ type: "arrow", id });
    }
  });

  Object.entries(objects.texts).forEach(([id, textObj]) => {
    const textWidth = ctx.measureText(textObj.text).width;
    const textHeight = 20;
    const textRect = {
      x: textObj.x,
      y: textObj.y - 10,
      width: textWidth,
      height: textHeight,
    };
    if (rectangleIntersectsRect(textRect, rect)) {
      selectedObjects.push({ type: "text", id });
    }
  });
}

function deleteSelectedObjects() {
  selectedObjects.forEach(({ type, id }) => {
    if (type === "rectangle") {
      delete objects.rectangles[id];
    } else if (type === "arrow") {
      delete objects.arrows[id];
    } else if (type === "text") {
      delete objects.texts[id];
    }
  });
  selectedObjects = [];
  redrawCanvas();
}

function createNormalizedRect(x1, y1, x2, y2) {
  return {
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    width: Math.abs(x2 - x1),
    height: Math.abs(y2 - y1),
  };
}

function rectangleIntersectsRect(rect1, rect2) {
  return (
    rect1.x < rect2.x + rect2.width &&
    rect1.x + rect1.width > rect2.x &&
    rect1.y < rect2.y + rect2.height &&
    rect1.y + rect1.height > rect2.y
  );
}

function hitTestRectangle(x, y, rect) {
  return (
    x >= rect.x &&
    x <= rect.x + rect.width &&
    y >= rect.y &&
    y <= rect.y + rect.height
  );
}

function hitTestLine(px, py, x1, y1, x2, y2) {
  const dist =
    Math.abs((y2 - y1) * px - (x2 - x1) * py + x2 * y1 - y2 * x1) /
    Math.sqrt((y2 - y1) ** 2 + (x2 - x1) ** 2);
  const buffer = 7;
  return dist < buffer;
}

function redrawCanvas(blinkCursor = false) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  Object.values(objects.rectangles).forEach((rect) => {
    ctx.strokeStyle = selectedObjects.some(
      (obj) => obj.type === "rectangle" && obj.id === rect.id,
    )
      ? "blue"
      : "black";
    ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
    drawText(rect.x + rect.width / 2, rect.y + rect.height / 2, rect.text);
  });

  Object.values(objects.arrows).forEach((arrow) => {
    ctx.strokeStyle = selectedObjects.some(
      (obj) => obj.type === "arrow" && obj.id === arrow.id,
    )
      ? "blue"
      : "black";
    drawArrow(arrow.startX, arrow.startY, arrow.endX, arrow.endY);
    drawText(
      (arrow.startX + arrow.endX) / 2,
      (arrow.startY + arrow.endY) / 2,
      arrow.text,
    );
  });

  Object.values(objects.texts).forEach((textObj) => {
    ctx.strokeStyle = selectedObjects.some(
      (obj) => obj.type === "text" && obj.id === textObj.id,
    )
      ? "blue"
      : "black";
    drawText(textObj.x, textObj.y, textObj.text);
  });

  if (isSelecting) {
    ctx.strokeStyle = "gray";
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(startX, startY, endX - startX, endY - startY);
    ctx.setLineDash([]);
  }

  if (isTyping && blinkCursor) {
    drawText(typingX, typingY, typedText, true);
  }
  ctx.strokeStyle = "black";
}

function drawText(x: number, y: number, text: string, drawCursor = false) {
  ctx.fillStyle = "black";
  ctx.font = "12px serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);

  if (drawCursor) {
    const cursorX = x + ctx.measureText(text).width;
    ctx.beginPath();
    ctx.moveTo(cursorX, y - 10);
    ctx.lineTo(cursorX, y + 10);
    ctx.stroke();
  }
}

function drawArrow(x1, y1, x2, y2) {
  const headLength = 15;
  const headWidth = 8;
  const lineWidth = 2;
  const angle = Math.atan2(y2 - y1, x2 - x1);

  ctx.save();

  ctx.lineWidth = lineWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - headLength * Math.cos(angle - Math.PI / headWidth),
    y2 - headLength * Math.sin(angle - Math.PI / headWidth),
  );
  ctx.lineTo(
    x2 - headLength * 0.8 * Math.cos(angle),
    y2 - headLength * 0.8 * Math.sin(angle),
  );
  ctx.lineTo(
    x2 - headLength * Math.cos(angle + Math.PI / headWidth),
    y2 - headLength * Math.sin(angle + Math.PI / headWidth),
  );
  ctx.closePath();

  ctx.fillStyle = ctx.strokeStyle;
  ctx.fill();

  ctx.restore();
}
