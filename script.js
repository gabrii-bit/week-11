const clock = document.getElementById("clock");

function updateClock() {
  clock.textContent = new Date().toLocaleTimeString("en-GB", { hour12: false });
}

updateClock();
setInterval(updateClock, 1000);

const markers = [...document.querySelectorAll(".marker")];
const filters = [...document.querySelectorAll(".filter")];

filters.forEach((button) => {
  button.addEventListener("click", () => {
    filters.forEach((item) => item.classList.remove("active"));
    button.classList.add("active");

    const filter = button.dataset.filter;
    markers.forEach((marker) => {
      marker.classList.toggle("hidden", filter !== "all" && marker.dataset.type !== filter);
    });
  });
});

const locationCard = document.getElementById("locationCard");
const locationType = document.getElementById("locationType");
const locationName = document.getElementById("locationName");
const locationDetail = document.getElementById("locationDetail");

markers.forEach((marker) => {
  marker.addEventListener("click", () => {
    const type = marker.dataset.type;
    locationCard.className = "location-card";
    if (type !== "safe") locationCard.classList.add(type);

    locationType.textContent =
      type === "safe" ? "SAFE ZONE" :
      type === "danger" ? "HOSTILE ZONE" : "SUPPLY CACHE";
    locationName.textContent = marker.dataset.name.toUpperCase();
    locationDetail.textContent = marker.dataset.detail;
  });
});

document.getElementById("closeCard").addEventListener("click", () => {
  locationCard.style.display = "none";
});

markers.forEach((marker) => {
  marker.addEventListener("click", () => {
    locationCard.style.display = "flex";
  });
});

const scanSweep = document.getElementById("scanSweep");
const scanButton = document.getElementById("scanButton");
const scanLabel = document.getElementById("scanLabel");

scanButton.addEventListener("click", () => {
  scanSweep.classList.remove("active");
  void scanSweep.offsetWidth;
  scanSweep.classList.add("active");
  scanLabel.textContent = "SCANNING...";
  scanButton.disabled = true;

  setTimeout(() => {
    scanSweep.classList.remove("active");
    scanLabel.textContent = "SCAN AREA";
    scanButton.disabled = false;
  }, 1800);
});

let zoom = 1;
const terrain = document.querySelector(".terrain");

document.getElementById("zoomIn").addEventListener("click", () => {
  zoom = Math.min(1.35, zoom + 0.1);
  terrain.style.transform = `scale(${zoom})`;
});

document.getElementById("zoomOut").addEventListener("click", () => {
  zoom = Math.max(1, zoom - 0.1);
  terrain.style.transform = `scale(${zoom})`;
});

document.getElementById("locate").addEventListener("click", () => {
  zoom = 1.12;
  terrain.style.transform = `scale(${zoom})`;
  document.querySelector(".small-marker.safe-marker").animate(
    [
      { boxShadow: "0 0 0 0 rgba(104,112,90,.8)" },
      { boxShadow: "0 0 0 22px rgba(104,112,90,0)" }
    ],
    { duration: 900 }
  );
});

const survivor = document.getElementById("survivor");
const ammoCount = document.getElementById("ammoCount");
const weaponHud = document.querySelector(".weapon-hud");
const mapCanvas = document.getElementById("mapCanvas");
const weapons = [
  { id: "m249", name: "M249", magazine: 60, fireRate: 85, damage: 1, description: "Rapid fire · 60-round belt" },
  { id: "carbine", name: "CARBINE", magazine: 30, fireRate: 180, damage: 2, description: "Balanced · 30-round magazine" },
  { id: "shotgun", name: "SHOTGUN", magazine: 8, fireRate: 500, damage: 4, description: "Heavy hit · 8 shells" },
  { id: "sidearm", name: "SIDEARM", magazine: 15, fireRate: 260, damage: 1, description: "Quick backup · 15 rounds" }
];
let selectedWeapon = weapons[0];
let ammo = selectedWeapon.magazine;
let firing = false;
let fireTimer = null;
let reloading = false;
let aimEvent = null;
let gameStarted = false;
const keys = new Set();

const survivorPosition = {
  x: mapCanvas.clientWidth * 0.38,
  y: mapCanvas.clientHeight * 0.39
};

function placeSurvivor() {
  survivor.style.left = `${survivorPosition.x}px`;
  survivor.style.top = `${survivorPosition.y}px`;
}

placeSurvivor();

function updateSurvivorMovement() {
  if (!gameStarted || dead) {
    survivor.classList.remove("moving");
    requestAnimationFrame(updateSurvivorMovement);
    return;
  }

  const speed = 3.2;
  let dx = 0;
  let dy = 0;

  if (keys.has("w") || keys.has("arrowup")) dy -= speed;
  if (keys.has("s") || keys.has("arrowdown")) dy += speed;
  if (keys.has("a") || keys.has("arrowleft")) dx -= speed;
  if (keys.has("d") || keys.has("arrowright")) dx += speed;

  if (dx !== 0 && dy !== 0) {
    dx *= 0.707;
    dy *= 0.707;
  }

  survivorPosition.x = Math.max(22, Math.min(mapCanvas.clientWidth - 22, survivorPosition.x + dx));
  survivorPosition.y = Math.max(28, Math.min(mapCanvas.clientHeight - 28, survivorPosition.y + dy));
  survivor.classList.toggle("moving", dx !== 0 || dy !== 0);
  placeSurvivor();
  requestAnimationFrame(updateSurvivorMovement);
}

requestAnimationFrame(updateSurvivorMovement);

function createShot(event) {
  if (reloading || ammo <= 0) {
    if (!reloading) reload();
    return;
  }

  ammo -= 1;
  ammoCount.textContent = String(ammo).padStart(2, "0");
  survivor.classList.add("recoil");
  setTimeout(() => survivor.classList.remove("recoil"), 70);

  const canvasRect = mapCanvas.getBoundingClientRect();
  const survivorRect = survivor.getBoundingClientRect();
  const facingLeft = survivor.classList.contains("face-left");
  const startX = survivorRect.left - canvasRect.left + (facingLeft ? -28 : 70);
  const startY = survivorRect.top - canvasRect.top + 25;
  const endX = event.clientX - canvasRect.left;
  const endY = event.clientY - canvasRect.top;
  const dx = endX - startX;
  const dy = endY - startY;
  const distance = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx) * 180 / Math.PI;

  const flash = document.createElement("div");
  flash.className = "muzzle-flash";
  flash.style.left = `${startX}px`;
  flash.style.top = `${startY}px`;
  mapCanvas.appendChild(flash);

  const bullet = document.createElement("div");
  bullet.className = "bullet";
  bullet.style.left = `${startX}px`;
  bullet.style.top = `${startY}px`;
  bullet.style.width = `${Math.min(distance, 34)}px`;
  bullet.style.setProperty("--dx", `${dx}px`);
  bullet.style.setProperty("--dy", `${dy}px`);
  bullet.style.setProperty("--angle", `${angle}deg`);
  bullet.style.transform = `rotate(${angle}deg)`;
  mapCanvas.appendChild(bullet);

  setTimeout(() => {
    flash.remove();
    bullet.remove();
  }, 180);

  if (ammo === 0) reload();
}

function reload() {
  reloading = true;
  weaponHud.classList.add("reloading");
  ammoCount.textContent = "--";
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => {
    ammo = selectedWeapon.magazine;
    reloading = false;
    updateWeaponHud();
    weaponHud.classList.remove("reloading");
  }, 900);
}

mapCanvas.addEventListener("mousedown", (event) => {
  if (!gameStarted || dead || event.target.closest(".map-controls, .location-card, .marker, .scan-button")) return;
  firing = true;
  aimEvent = event;
  createShot(event);
  fireTimer = setInterval(() => {
    if (firing && aimEvent) createShot(aimEvent);
  }, selectedWeapon.fireRate);
});

mapCanvas.addEventListener("mousemove", (event) => {
  if (firing) aimEvent = event;

  const canvasRect = mapCanvas.getBoundingClientRect();
  const survivorRect = survivor.getBoundingClientRect();
  const dx = event.clientX - (survivorRect.left + survivorRect.width * 0.5);
  const dy = event.clientY - (survivorRect.top + survivorRect.height * 0.45);
  const aimAngle = Math.atan2(dy, dx) * 180 / Math.PI;
  const facingLeft = dx < 0;
  survivor.classList.toggle("face-left", facingLeft);
  const angle = facingLeft ? 180 - aimAngle : aimAngle;
  survivor.querySelector(".gun").style.transform = `rotate(${angle}deg)`;
  survivor.querySelector(".arm").style.transform = `rotate(${angle}deg)`;
});

window.addEventListener("mouseup", () => {
  firing = false;
  clearInterval(fireTimer);
});

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  keys.add(key);
  if (key === "r" && !reloading) reload();
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

const healthFill = document.getElementById("healthFill");
const healthText = document.getElementById("healthText");
const waveNumber = document.getElementById("waveNumber");
const zombieCount = document.getElementById("zombieCount");
const deathScreen = document.getElementById("deathScreen");
const deathStreak = document.getElementById("deathStreak");
const bestWaveMenu = document.getElementById("bestWaveMenu");
let health = 100;
let wave = 1;
let dead = false;
let zombies = [];
let waveTransition = false;
let medkits = [];
let lastMedkitSpawn = 0;
let bestWaveStreak = Number(localStorage.getItem("afterfallBestWaveStreak")) || 0;
let spawnTimers = [];
let waveAdvanceTimer = null;
let reloadTimer = null;

function updateBestWave() {
  bestWaveStreak = Math.max(bestWaveStreak, wave);
  localStorage.setItem("afterfallBestWaveStreak", String(bestWaveStreak));
  bestWaveMenu.textContent = String(bestWaveStreak);
}

bestWaveMenu.textContent = String(bestWaveStreak);

function setHealth(value) {
  health = Math.max(0, value);
  healthFill.style.width = `${health}%`;
  healthFill.style.background = health > 60 ? "var(--green)" : health > 30 ? "#b59b54" : "var(--red)";
  healthText.textContent = `${health} HP`;

  if (health === 0 && !dead) {
    dead = true;
    gameStarted = false;
    survivor.classList.add("dead");
    firing = false;
    clearInterval(fireTimer);
    clearTimeout(waveAdvanceTimer);
    spawnTimers.forEach(clearTimeout);
    spawnTimers = [];
    updateBestWave();
    zombieCount.textContent = "SURVIVOR DOWN";
    deathStreak.textContent = `Wave streak: ${wave} · Best: ${bestWaveStreak}`;
    deathScreen.hidden = false;
  }
}

function spawnZombie() {
  const edge = Math.floor(Math.random() * 4);
  let x;
  let y;

  if (edge === 0) { x = 20 + Math.random() * (mapCanvas.clientWidth - 40); y = -20; }
  if (edge === 1) { x = mapCanvas.clientWidth + 20; y = 20 + Math.random() * (mapCanvas.clientHeight - 40); }
  if (edge === 2) { x = 20 + Math.random() * (mapCanvas.clientWidth - 40); y = mapCanvas.clientHeight + 20; }
  if (edge === 3) { x = -20; y = 20 + Math.random() * (mapCanvas.clientHeight - 40); }

  const element = document.createElement("div");
  element.className = "zombie";
  element.innerHTML = '<div class="zombie-shadow"></div><div class="zombie-body"><div class="zombie-head"></div><div class="zombie-torso"></div><div class="zombie-arm"></div></div>';
  mapCanvas.appendChild(element);

  const zombie = {
    element,
    x,
    y,
    hp: 3 + Math.floor((wave - 1) / 2),
    damage: Math.min(8 + (wave - 1) * 2, 24),
    attackCooldown: Math.max(350, 1100 - (wave - 1) * 60),
    lastAttack: 0,
    speed: (0.42 + Math.random() * 0.42) * (1 + (wave - 1) * 0.1)
  };
  zombies.push(zombie);
  placeZombie(zombie);
}

function placeZombie(zombie) {
  zombie.element.style.left = `${zombie.x}px`;
  zombie.element.style.top = `${zombie.y}px`;
}

function spawnWave(count) {
  spawnTimers.forEach(clearTimeout);
  spawnTimers = [];
  waveTransition = true;
  zombieCount.textContent = `${count} INFECTED`;
  for (let i = 0; i < count; i++) {
    const timer = setTimeout(() => {
      if (!dead) spawnZombie();
    }, i * 350);
    spawnTimers.push(timer);
  }
  const finishTimer = setTimeout(() => {
    if (!dead) waveTransition = false;
  }, count * 350 + 100);
  spawnTimers.push(finishTimer);
}

function spawnMedkit() {
  const element = document.createElement("div");
  element.className = "medkit";
  element.setAttribute("aria-label", "Medkit");
  element.innerHTML = "<small>MEDKIT</small>";

  let x;
  let y;
  let attempts = 0;
  do {
    x = 35 + Math.random() * Math.max(0, mapCanvas.clientWidth - 70);
    y = 35 + Math.random() * Math.max(0, mapCanvas.clientHeight - 70);
    attempts += 1;
  } while (Math.hypot(survivorPosition.x - x, survivorPosition.y - y) < 100 && attempts < 8);

  element.style.left = `${x}px`;
  element.style.top = `${y}px`;
  mapCanvas.appendChild(element);
  medkits.push({ element, x, y });
}

function updateMedkits(time) {
  if (time - lastMedkitSpawn >= 18000) {
    lastMedkitSpawn = time;
    if (medkits.length < 2) spawnMedkit();
  }

  medkits = medkits.filter((medkit) => {
    if (health >= 100 || Math.hypot(survivorPosition.x - medkit.x, survivorPosition.y - medkit.y) > 32) {
      return true;
    }

    const restored = Math.min(20, 100 - health);
    setHealth(health + 20);
    medkit.element.remove();
    const notice = document.createElement("span");
    notice.className = "heal-notice";
    notice.textContent = `+${restored} HP`;
    notice.style.left = `${survivorPosition.x}px`;
    notice.style.top = `${survivorPosition.y - 28}px`;
    mapCanvas.appendChild(notice);
    setTimeout(() => notice.remove(), 1000);
    return false;
  });
}

function distancePointToSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lengthSquared = abx * abx + aby * aby;
  if (lengthSquared === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lengthSquared));
  return Math.hypot(px - (ax + t * abx), py - (ay + t * aby));
}

function hitZombies(startX, startY, endX, endY) {
  let closest = null;
  let closestDistance = Infinity;

  zombies.forEach((zombie) => {
    const distance = distancePointToSegment(zombie.x, zombie.y, startX, startY, endX, endY);
    if (distance < 23 && distance < closestDistance) {
      closest = zombie;
      closestDistance = distance;
    }
  });

  if (!closest) return;
  closest.hp -= selectedWeapon.damage;
  closest.element.classList.remove("zombie-hit");
  void closest.element.offsetWidth;
  closest.element.classList.add("zombie-hit");

  if (closest.hp <= 0) {
    closest.element.remove();
    zombies = zombies.filter((zombie) => zombie !== closest);
  }
}

const originalCreateShot = createShot;
createShot = function (event) {
  if (reloading || ammo <= 0 || dead) return originalCreateShot(event);
  const canvasRect = mapCanvas.getBoundingClientRect();
  const survivorRect = survivor.getBoundingClientRect();
  const facingLeft = survivor.classList.contains("face-left");
  const startX = survivorRect.left - canvasRect.left + (facingLeft ? -28 : 70);
  const startY = survivorRect.top - canvasRect.top + 25;
  const endX = event.clientX - canvasRect.left;
  const endY = event.clientY - canvasRect.top;
  hitZombies(startX, startY, endX, endY);
  originalCreateShot(event);
};

function updateZombies(time) {
  if (gameStarted && !dead) {
    updateMedkits(time);
    zombies.forEach((zombie) => {
      if (dead) return;
      const dx = survivorPosition.x - zombie.x;
      const dy = survivorPosition.y - zombie.y;
      const distance = Math.hypot(dx, dy);

      if (distance > 34) {
        zombie.x += (dx / distance) * zombie.speed;
        zombie.y += (dy / distance) * zombie.speed;
        placeZombie(zombie);
      } else if (time - zombie.lastAttack > zombie.attackCooldown) {
        setHealth(health - zombie.damage);
        survivor.animate(
          [{ filter: "brightness(1)" }, { filter: "brightness(2) sepia(1)" }, { filter: "none" }],
          { duration: 180 }
        );
        zombie.lastAttack = time;
      }
    });

    if (!dead) zombieCount.textContent = `${zombies.length} INFECTED`;

    if (!dead && zombies.length === 0 && !waveTransition) {
      waveTransition = true;
      zombieCount.textContent = "WAVE CLEAR";
      waveAdvanceTimer = setTimeout(() => {
        if (!dead) {
          updateBestWave();
          wave += 1;
          waveNumber.textContent = String(wave);
          spawnWave(4 + wave * 2);
        }
      }, 3000);
    }
  }

  requestAnimationFrame(updateZombies);
}

requestAnimationFrame(updateZombies);

function updateWeaponHud() {
  weaponHud.querySelector("span").textContent = selectedWeapon.name;
  weaponHud.querySelector("small").textContent = `/ ${selectedWeapon.magazine}`;
  ammoCount.textContent = String(ammo).padStart(2, "0");
}

const gameMenu = document.getElementById("gameMenu");
const selectionPanel = document.getElementById("selectionPanel");
const selectionEyebrow = document.getElementById("selectionEyebrow");
const selectionTitle = document.getElementById("selectionTitle");
const selectionOptions = document.getElementById("selectionOptions");
const suits = [
  { id: "default", name: "WASTELAND", className: "", description: "Field-worn starter gear" },
  { id: "hazmat", name: "HAZMAT", className: "suit-hazmat", description: "High-visibility protective suit" },
  { id: "ranger", name: "RANGER", className: "suit-ranger", description: "Olive recon and patrol kit" },
  { id: "shadow", name: "SHADOW", className: "suit-shadow", description: "Dark low-profile armor" }
];
let selectedSuit = suits[0];
let openMenu = "";

function renderSelectionOptions(options, type) {
  selectionOptions.replaceChildren();
  options.forEach((option) => {
    const choice = document.createElement("button");
    choice.className = "choice-card";
    choice.type = "button";
    choice.classList.toggle(
      "selected",
      type === "weapons" ? option.id === selectedWeapon.id : option.id === selectedSuit.id
    );

    if (type === "suits") {
      const swatch = document.createElement("span");
      swatch.className = `choice-swatch ${option.className}`;
      choice.appendChild(swatch);
    }

    const name = document.createElement("strong");
    name.textContent = option.name;
    const description = document.createElement("small");
    description.textContent = type === "weapons"
      ? `${option.description} · ${option.damage} DMG`
      : option.description;
    choice.append(name, description);
    choice.addEventListener("click", () => {
      if (type === "weapons") {
        selectedWeapon = option;
        ammo = selectedWeapon.magazine;
        updateWeaponHud();
      } else {
        selectedSuit = option;
        suits.forEach((suit) => {
          if (suit.className) survivor.classList.remove(suit.className);
        });
        if (selectedSuit.className) survivor.classList.add(selectedSuit.className);
      }
      renderSelectionOptions(options, type);
    });
    selectionOptions.appendChild(choice);
  });
}

document.querySelectorAll(".menu-action[data-menu]").forEach((button) => {
  button.addEventListener("click", () => {
    const type = button.dataset.menu;
    if (openMenu === type) {
      selectionPanel.hidden = true;
      openMenu = "";
      return;
    }

    openMenu = type;
    selectionPanel.hidden = false;
    selectionEyebrow.textContent = type === "weapons" ? "ARSENAL / INFINITE RESERVE" : "SURVIVOR / FIELD KIT";
    selectionTitle.textContent = type === "weapons" ? "SELECT WEAPON" : "SELECT SUIT";
    renderSelectionOptions(type === "weapons" ? weapons : suits, type);
  });
});

document.getElementById("closeSelection").addEventListener("click", () => {
  selectionPanel.hidden = true;
  openMenu = "";
});

function clearBattlefield() {
  clearTimeout(waveAdvanceTimer);
  waveAdvanceTimer = null;
  spawnTimers.forEach(clearTimeout);
  spawnTimers = [];
  zombies.forEach((zombie) => zombie.element.remove());
  zombies = [];
  medkits.forEach((medkit) => medkit.element.remove());
  medkits = [];
  mapCanvas.querySelectorAll(".bullet,.muzzle-flash,.heal-notice").forEach((element) => element.remove());
  waveTransition = false;
}

function resetSurvivor() {
  firing = false;
  clearInterval(fireTimer);
  clearTimeout(reloadTimer);
  reloading = false;
  weaponHud.classList.remove("reloading");
  dead = false;
  health = 100;
  healthFill.style.width = "100%";
  healthFill.style.background = "var(--green)";
  healthText.textContent = "100 HP";
  survivor.classList.remove("dead");
  survivorPosition.x = mapCanvas.clientWidth * 0.38;
  survivorPosition.y = mapCanvas.clientHeight * 0.39;
  placeSurvivor();
  ammo = selectedWeapon.magazine;
  updateWeaponHud();
  waveNumber.textContent = String(wave);
}

function startGame() {
  clearBattlefield();
  resetSurvivor();
  gameStarted = true;
  gameMenu.hidden = true;
  deathScreen.hidden = true;
  keys.clear();
  updateBestWave();
  spawnWave(4 + wave * 2);
  spawnMedkit();
  lastMedkitSpawn = performance.now();
}

document.getElementById("playButton").addEventListener("click", startGame);

document.getElementById("tryAgainButton").addEventListener("click", startGame);

document.getElementById("returnMenuButton").addEventListener("click", () => {
  clearBattlefield();
  resetSurvivor();
  gameStarted = false;
  deathScreen.hidden = true;
  gameMenu.hidden = false;
  zombieCount.textContent = "READY";
  selectionPanel.hidden = true;
  openMenu = "";
  bestWaveMenu.textContent = String(bestWaveStreak);
});