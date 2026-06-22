'use strict';

const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../../data/dinoswiki.db');

const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new DatabaseSync(DB_PATH);

db.exec("PRAGMA journal_mode = WAL");
db.exec("PRAGMA foreign_keys = ON");

function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      is_verified INTEGER NOT NULL DEFAULT 0,
      verification_token TEXT,
      verification_token_expires INTEGER,
      password_reset_token TEXT,
      password_reset_expires INTEGER,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS dinosaurs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      scientific_name TEXT NOT NULL,
      period TEXT NOT NULL,
      diet TEXT NOT NULL CHECK(diet IN ('carnivore','herbivore','omnivore')),
      length_m REAL,
      weight_kg REAL,
      region TEXT,
      description TEXT NOT NULL,
      fun_fact TEXT,
      image_url TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      dinosaur_id INTEGER NOT NULL,
      viewed_at INTEGER NOT NULL DEFAULT (unixepoch()),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (dinosaur_id) REFERENCES dinosaurs(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_history_user ON history(user_id);
    CREATE INDEX IF NOT EXISTS idx_history_dino ON history(dinosaur_id);
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_users_verification ON users(verification_token);
  `);

  const count = db.prepare('SELECT COUNT(*) as c FROM dinosaurs').get();
  if (count.c === 0) {
    const insert = db.prepare(`
      INSERT INTO dinosaurs (name, scientific_name, period, diet, length_m, weight_kg, region, description, fun_fact, image_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const dinos = [
      ['Tyrannosaurus Rex','Tyrannosaurus rex','Cretácico Tardío (68–66 Ma)','carnivore',12.3,8000,'América del Norte','El Tyrannosaurus rex es uno de los dinosaurios carnívoros más grandes que jamás haya existido. Con sus poderosas mandíbulas capaces de ejercer una fuerza de mordida de hasta 57,000 N, era el depredador ápex de su ecosistema. Sus diminutos brazos delanteros contrastan dramáticamente con el resto de su cuerpo, aunque eran sorprendentemente fuertes.','A pesar de su ferocidad, estudios recientes sugieren que el T. rex podría haber tenido labios que cubrían sus dientes, similar a los lagartos modernos.','/images/icon-192.svg'],
      ['Triceratops','Triceratops horridus','Cretácico Tardío (68–66 Ma)','herbivore',9.0,12000,'América del Norte','El Triceratops es reconocible al instante por sus tres cuernos faciales y su gran gola ósea. Era uno de los herbívoros más grandes de su época, usaba su pico córneo para cortar plantas resistentes. Se cree que sus cuernos y gola servían para defensa, reconocimiento visual y exhibición sexual.','Los cuernos del Triceratops podían alcanzar más de 1 metro de longitud. Evidencias fósiles muestran cicatrices de mordidas de T. rex en sus huesos.','/images/icon-192.svg'],
      ['Velociraptor','Velociraptor mongoliensis','Cretácico Tardío (75–71 Ma)','carnivore',1.8,15,'Asia Central (Mongolia)','Contrario a su representación en el cine, el Velociraptor era del tamaño de un pavo y estaba cubierto de plumas. Era un cazador ágil e inteligente que utilizaba su característica garra en forma de hoz para sujetar y controlar a sus presas. Vivía en los desiertos de lo que hoy es Mongolia.','Un fósil extraordinario encontrado en Mongolia muestra a un Velociraptor y un Protoceratops en plena lucha, preservados para siempre por un derrumbe de arena hace 75 millones de años.','/images/icon-192.svg'],
      ['Brachiosaurus','Brachiosaurus altithorax','Jurásico Tardío (154–153 Ma)','herbivore',26.0,56000,'América del Norte, África','El Brachiosaurus es uno de los dinosaurios más grandes conocidos. A diferencia de otros saurópodos, sus patas delanteras eran más largas que las traseras, dándole una postura inclinada hacia adelante y permitiéndole alcanzar vegetación a gran altura. Se estima que podría alcanzar ramas a 9 metros del suelo.','A pesar de su enorme tamaño, el cerebro del Brachiosaurus era del tamaño de una pelota de tenis. Necesitaba consumir aproximadamente 400 kg de vegetación al día para sobrevivir.','/images/icon-192.svg'],
      ['Stegosaurus','Stegosaurus stenops','Jurásico Tardío (155–150 Ma)','herbivore',9.0,5000,'América del Norte, Europa','El Stegosaurus es famoso por las dos filas de placas óseas romboidales que recorrían su lomo y su cola equipada con cuatro pinchos llamados thagomizer. Las placas pudieron servir para regulación térmica o exhibición visual. Era un herbívoro lento que pastaba plantas bajas.','El Stegosaurus tenía un cerebro del tamaño de una nuez. Esto dio origen al mito del segundo cerebro, aunque en realidad era solo tejido nervioso en la cadera.','/images/icon-192.svg'],
      ['Pterodactylus','Pterodactylus antiquus','Jurásico Tardío (150–148 Ma)','carnivore',1.0,5,'Europa (Alemania, Francia)','El Pterodactylus fue el primer pterosaurio descrito por la ciencia, en 1809. Aunque no es un dinosaurio, coexistió con ellos. Era relativamente pequeño, con una envergadura de hasta 1 metro, y se alimentaba principalmente de peces e insectos.','El nombre Pterodactylus significa dedo alado en griego. Su cuarta dedo de la mano estaba extremadamente elongado para soportar la membrana alar, similar a los murciélagos modernos.','/images/icon-192.svg'],
      ['Ankylosaurus','Ankylosaurus magniventris','Cretácico Tardío (68–66 Ma)','herbivore',8.0,8000,'América del Norte','El Ankylosaurus era la fortaleza viviente del Cretácico. Su cuerpo estaba cubierto de placas óseas dérmicas llamadas osteodermos, y en el extremo de su cola tenía una maza ósea maciza capaz de romper huesos. Era un herbívoro de movimiento lento pero virtualmente impenetrable.','La maza de la cola del Ankylosaurus pesaba entre 30 y 60 kg. Estudios biomecánicos sugieren que podía golpear con suficiente fuerza como para fracturar los huesos de un T. rex.','/images/icon-192.svg'],
      ['Spinosaurus','Spinosaurus aegyptiacus','Cretácico Medio (99–93 Ma)','carnivore',15.0,20000,'Norte de África (Egipto, Marruecos)','El Spinosaurus es el dinosaurio carnívoro más grande conocido, superando incluso al T. rex en longitud. Su rasgo más distintivo es la enorme vela dorsal formada por espinas neurales. Investigaciones recientes sugieren que era principalmente acuático y se alimentaba de peces.','El Spinosaurus fue descubierto por primera vez en 1912, pero los fósiles originales fueron destruidos en un bombardeo en la Segunda Guerra Mundial en 1944.','/images/icon-192.svg'],
      ['Parasaurolophus','Parasaurolophus walkeri','Cretácico Tardío (76–74 Ma)','herbivore',9.5,2500,'América del Norte','El Parasaurolophus es un hadrosáurido conocido por su distintiva cresta tubular hueca que se extendía hacia atrás desde la parte superior del cráneo. Podía caminar tanto en dos como en cuatro patas y vivía en grandes manadas.','Simulaciones computacionales revelan que la cresta del Parasaurolophus funcionaba como un instrumento musical: creaba sonidos de baja frecuencia similares a un trombón, audibles a kilómetros de distancia.','/images/icon-192.svg'],
      ['Pachycephalosaurus','Pachycephalosaurus wyomingensis','Cretácico Tardío (70–66 Ma)','omnivore',4.5,450,'América del Norte','El Pachycephalosaurus tenía una cúpula craneal de hueso macizo de hasta 25 cm de grosor. Era bípedo y se cree que usaba su cabeza en combates de exhibición territorial. Era omnívoro, alimentándose de semillas, frutos, hojas e insectos.','Análisis recientes del tejido óseo sugieren que el Pachycephalosaurus hacía choques laterales con la cabeza en lugar de embestidas frontales, para evitar daño cerebral.','/images/icon-192.svg'],
      ['Allosaurus','Allosaurus fragilis','Jurásico Tardío (155–145 Ma)','carnivore',9.5,2300,'América del Norte, Europa','El Allosaurus fue el gran depredador del Jurásico. Tenía crestas óseas sobre los ojos y poderosas mandíbulas con dientes serrados. Algunos paleontólogos creen que cazaba en grupos para abatir saurópodos gigantes.','En el sitio fósil de Cleveland-Lloyd Quarry en Utah se han encontrado restos de más de 46 individuos de Allosaurus. Las teorías incluyen desde trampas de barro hasta manantiales venenosos.','/images/icon-192.svg'],
      ['Diplodocus','Diplodocus carnegii','Jurásico Tardío (154–150 Ma)','herbivore',27.0,16000,'América del Norte','El Diplodocus es uno de los dinosaurios más largos conocidos gracias a su extremadamente larga cola, que representaba casi la mitad de su longitud total. Tenía dientes en forma de lápiz solo en la parte frontal de su boca y pastaba vegetación a media altura.','La cola del Diplodocus podía moverse tan rápido que la punta superaba la velocidad del sonido, creando un estallido sónico de hasta 200 dB para defensa o comunicación.','/images/icon-192.svg']
    ];

    for (const d of dinos) {
      insert.run(...d);
    }
    console.log('[DB] Seed: 12 dinosaurios insertados.');
  }

  console.log('[DB] Base de datos inicializada correctamente.');
}

initializeDatabase();

module.exports = db;
