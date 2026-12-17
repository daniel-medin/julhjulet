const wheelSensorSteps = 4096;
const physicalFieldCount = 12;
const wheelCalibrationColorNames = { neutral: 'gula', good: 'gröna', bad: 'röda', secret: 'svarta' };

function validWheelRaw(raw) {
  return Number.isInteger(raw) && raw >= 0 && raw < wheelSensorSteps;
}

function wheelCalibrationOffset(raw, origin, direction) {
  return ((raw - origin) * direction + wheelSensorSteps) % wheelSensorSteps;
}

function wheelCalibrationFromReadings(readings) {
  if (!Array.isArray(readings) || !readings.length || readings.length > physicalFieldCount
    || !Array.from(readings).every(validWheelRaw)) return null;
  for (const direction of [1, -1]) {
    const origin = readings[0];
    const offsets = readings.map(raw => wheelCalibrationOffset(raw, origin, direction));
    // Små skillnader mellan två avläsningar kan vara givardarr vid samma spik.
    const minimumGap = 9;
    if (offsets.at(-1) <= wheelSensorSteps - minimumGap
      && offsets.every((offset, index) => !index || offset - offsets[index - 1] >= minimumGap)) {
      return { origin, direction, offsets };
    }
  }
  return null;
}

function wheelCalibrationKey(address) {
  return `julhjulet.wheelCalibration.v1:${address}`;
}

function readWheelCalibration(address) {
  try {
    const readings = JSON.parse(localStorage.getItem(wheelCalibrationKey(address)));
    if (readings?.length === physicalFieldCount) return wheelCalibrationFromReadings(readings);
  } catch { /* En oläsbar kalibrering ersätts när användaren sparar en ny. */ }
  return null;
}

function calibratedWheelField(calibration, raw, fallback) {
  if (!calibration || !validWheelRaw(raw)) return fallback;
  const { origin, direction, offsets } = calibration;
  const position = wheelCalibrationOffset(raw, origin, direction);
  const next = offsets.findIndex(offset => position < offset);
  return next === -1 ? physicalFieldCount : next;
}

const wheelCalibrationDialog = document.querySelector('#wheel-calibration');
const wheelCalibrationDiagram = document.querySelector('#wheel-calibration-diagram');
const wheelCalibrationInstruction = document.querySelector('#wheel-calibration-instruction');
const wheelCalibrationFeedback = document.querySelector('#wheel-calibration-feedback');
const wheelCalibrationBack = document.querySelector('#wheel-calibration-back');
const wheelCalibrationCapture = document.querySelector('#wheel-calibration-capture');
let wheelCalibrationSession = null;

function drawWheelCalibration(fields, target, measuredOffsets) {
  const drawing = wheelCalibrationDiagram.getContext('2d');
  const center = 240;
  const radius = 192;
  const turn = Math.PI * 2;
  const angleAt = index => -Math.PI / 2 + turn * (measuredOffsets
    ? (measuredOffsets[index] ?? wheelSensorSteps) / wheelSensorSteps
    : (index - target) / fields.length);
  const point = (angle, distance) => [center + Math.cos(angle) * distance, center + Math.sin(angle) * distance];
  drawing.clearRect(0, 0, 480, 480);

  fields.forEach(({ color, id }, index) => {
    const start = angleAt(index);
    const end = angleAt(index + 1);
    drawing.beginPath();
    drawing.moveTo(center, center);
    drawing.arc(center, center, radius, start, end);
    drawing.closePath();
    drawing.fillStyle = color;
    drawing.fill();
    drawing.strokeStyle = '#fff8e9';
    drawing.lineWidth = 2;
    drawing.stroke();
    drawing.font = 'bold 35px Arial';
    drawing.textAlign = 'center';
    drawing.textBaseline = 'middle';
    drawing.fillStyle = id === 'neutral' ? '#123c31' : '#fff8e9';
    drawing.fillText(String(index + 1), ...point((start + end) / 2, 132));
  });

  fields.forEach((_, index) => {
    drawing.beginPath();
    drawing.arc(...point(angleAt(index), 179), index === target ? 11 : 5, 0, turn);
    drawing.fillStyle = index === target ? '#fff8e9' : '#e7c982';
    drawing.fill();
    drawing.strokeStyle = '#123c31';
    drawing.lineWidth = index === target ? 4 : 2;
    drawing.stroke();
  });
  drawing.beginPath();
  drawing.arc(center, center, 24, 0, turn);
  drawing.fillStyle = '#123c31';
  drawing.fill();
  drawing.strokeStyle = '#e7c982';
  drawing.stroke();

  if (target !== -1) {
    drawing.beginPath();
    drawing.moveTo(center - 16, 20);
    drawing.lineTo(center + 16, 20);
    drawing.lineTo(center, 53);
    drawing.closePath();
    drawing.fillStyle = '#fff8e9';
    drawing.fill();
  }
}

function renderWheelCalibration(session) {
  const fields = normalWheelFields();
  const step = session.readings.length;
  const complete = step === fields.length;
  if (complete) {
    wheelCalibrationInstruction.textContent = 'Alla 12 spikar är avlästa. Spara fältgränserna för det här hjulet.';
    drawWheelCalibration(fields, -1, wheelCalibrationFromReadings(session.readings).offsets);
  } else {
    const previous = (step + fields.length - 1) % fields.length;
    const colorName = index => wheelCalibrationColorNames[fields[index].id];
    wheelCalibrationInstruction.textContent = `Spik ${step + 1} av ${fields.length}. Ställ spiken mellan ${colorName(previous)} fält ${previous + 1} och ${colorName(step)} fält ${step + 1} rakt under flärpen, som på bilden.`;
    drawWheelCalibration(fields, step);
  }
  wheelCalibrationFeedback.textContent = '';
  wheelCalibrationBack.disabled = step === 0;
  wheelCalibrationCapture.textContent = complete ? 'Spara kalibrering' : 'Läs av spiken';
  wheelCalibrationCapture.removeAttribute('aria-disabled');
}

function openWheelCalibration(address, onSave) {
  wheelCalibrationSession = { address, onSave, readings: [], reading: false };
  renderWheelCalibration(wheelCalibrationSession);
  wheelCalibrationDialog.showModal();
}

wheelCalibrationBack.addEventListener('click', () => {
  if (!wheelCalibrationSession || wheelCalibrationSession.reading) return;
  wheelCalibrationSession.readings.pop();
  renderWheelCalibration(wheelCalibrationSession);
  wheelCalibrationCapture.focus();
});
document.querySelector('#wheel-calibration-cancel').addEventListener('click', () => wheelCalibrationDialog.close());
wheelCalibrationDialog.addEventListener('close', () => {
  if (!wheelCalibrationDialog.open) wheelCalibrationSession = null;
});

wheelCalibrationCapture.addEventListener('click', async () => {
  const session = wheelCalibrationSession;
  if (!session || session.reading || !wheelCalibrationDialog.open) return;
  if (session.readings.length === physicalFieldCount) {
    try { localStorage.setItem(wheelCalibrationKey(session.address), JSON.stringify(session.readings)); }
    catch {
      wheelCalibrationFeedback.textContent = 'Kalibreringen kunde inte sparas. Kontrollera att appen får spara data på den här enheten.';
      return;
    }
    rememberWheel(session.address);
    session.onSave();
    wheelCalibrationDialog.close();
    return;
  }

  session.reading = true;
  wheelCalibrationBack.disabled = true;
  wheelCalibrationCapture.setAttribute('aria-disabled', 'true');
  wheelCalibrationFeedback.textContent = 'Läser av vinkeln …';
  let status;
  try { status = await readPhysicalWheel(session.address); } catch { /* Visa anslutningsfelet nedan. */ }
  if (session !== wheelCalibrationSession || !wheelCalibrationDialog.open) return;
  session.reading = false;
  wheelCalibrationBack.disabled = !session.readings.length;
  wheelCalibrationCapture.removeAttribute('aria-disabled');
  if (!status || status.sensorError || status.moving || !validWheelRaw(status.raw)) {
    wheelCalibrationFeedback.textContent = !status ? 'Ingen kontakt med hjulet. Kontrollera adressen och Wi-Fi.'
      : status.sensorError ? wheelSensorMessage
        : status.moving ? 'Hjulet rör sig. Håll spiken stilla under flärpen och läs av igen.'
          : 'Hjulet skickar inget råvärde för vinkeln. Uppdatera ESP32-programmet för att kunna kalibrera.';
    return;
  }
  const readings = [...session.readings, status.raw];
  if (!wheelCalibrationFromReadings(readings)) {
    wheelCalibrationFeedback.textContent = 'Läget är för nära en tidigare spik eller ligger i fel ordning. Kontrollera bilden och försök igen.';
    return;
  }
  session.readings = readings;
  renderWheelCalibration(session);
});
