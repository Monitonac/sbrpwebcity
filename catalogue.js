import { city } from "./database.js";
export const vehicles = [
  [2, "1956", "Falcon Advance 100 Holiday Edition", 38500],
  [16, "1992", "Chevlon Captain", 4200],
  [25, "1988", "Bullhorn Foreman", 9200],
  [30, "", "Lawn Mower", 2600],
  [35, "1994", "Chevlon Captain LTZ", 5800],
  [39, "1994", "Chevlon Captain Antelope SS", 18500],
  [45, "2003", "Falcon Prime Eques", 5500],
  [50, "2002", "Chevlon Camion GMT 800 LTS", 9700],
  [54, "1995", "Overland Apache", 8600],
  [58, "2009", "Chevlon Captain", 7900],
  [66, "2003", "Falcon Traveller", 8500],
  [69, "1956", "Falcon Advance 100", 29900],
  [74, "", "4-Wheeler", 6500],
  [88, "1995", "Vellfire Evertt Extended Cab", 10400],
  [83, "1981", "Chevlon L/15", 14900],
  [92, "2013", "Falcon Global 350", 19500],
  [94, "2009", "Vellfire Prima", 6900],
  [99, "2014", "Elysion Slick", 11400],
  [102, "2007", "Chevlon Landslide", 11800],
  [108, "1981", "Chevlon Inferno", 21500],
  [0, "2005", "Chryslus Champion", 7400],
  [110, "2020", "Navara Imperium", 21800],
  [116, "1934", "Falcon Coupe", 47500],
  [121, "1981", "Chevlon L/35 Extended", 19600],
  [124, "2006", "Chevlon Commuter Van", 10800],
  [128, "2010", "Leland LTS", 12600],
  [132, "2013", "Falcon Scavenger", 16400],
  [135, "2008", "Chevlon Camion", 14900],
  [137, "1967", "Chevlon Corbeta C2", 94000],
  [141, "2025", "Vellfire Puremia", 36200],
  [144, "2017", "Falcon Aquarius STP", 24300],
  [147, "", "C18 Camper Trailer", 22800],
  [150, "2009", "Bullhorn BH15", 15700],
  [153, "", "Canyon Descender", 16900],
  [156, "1968", "Sentinel Platinum", 34500],
  [159, "2018", "Chevlon Camion", 31900],
  [164, "1969", "Bullhorn Prancer", 68000],
  [167, "2021", "Falcon Rampage Prairie", 39700],
  [170, "1984", "Vellfire Runabout", 19400],
  [173, "2016", "Falcon Scavenger", 21100],
  [0, "2005", "Chevlon Revver", 15900],
  [0, "1977", "Arrow Phoenix Nationals", 35800],
  [175, "2011", "Overland Apache", 14800],
  [178, "2018", "Overland Buckaroo", 34700],
  [182, "2022", "Bullhorn Pueblo V6", 36900],
  [186, "2024", "Falcon Scavenger Royal Ranch", 59800],
  [189, "2020", "Vellfire Riptide", 36800],
  [191, "2011", "Bullhorn Prancer S", 18400],
  [194, "2022", "Navara Boundary", 32500],
  [205, "2020", "Bullhorn Prancer C/T", 38200],
  [207, "2008", "Bullhorn Determinator", 17900],
  [209, "2023", "Vellfire Everest VRD Max", 54900],
  [214, "1969", "Falcon Stallion 350", 82500],
  [218, "2020", "Falcon Advance 350", 46500],
  [221, "2020", "Falcon Advance 450", 56800],
  [225, "2016", "Chevlon Amigo S", 22600],
  [0, "2022", "Falcon Advance XET", 61900],
  [233, "2021", "Chevlon Camion High Rock", 49300],
  [230, "2011", "Chevlon Amigo S", 19200],
  [235, "2019", "Chevlon Platoro", 32600],
  [238, "2022", "Vellfire Prairie", 48700],
  [241, "2022", "Bullhorn Determinator C/T", 49200],
  [244, "2017", "Falcon Advance Beast", 52900],
  [250, "2019", "Vellfire Pioneer", 56800],
  [258, "2020", "Overland Apache SFP", 81900],
  [0, "2023", "Averon Bremen VS Garde", 118000],
  [281, "2015", "Falcon Stallion 350", 75400],
  [0, "2013", "Navara Horizon", 99500],
  [301, "2022", "Stuttgart Landschaft", 156000],
];
export const tools = [
  ["Bate de béisbol", 700],
  ["Martillo", 550],
  ["Cuchillo", 200],
  ["Disruptor de RFID", 415],
  ["Ganzúa", 250],
  ["Palanca", 350],
  ["Cortador de cristal", 650],
  ["Linterna", 290],
  ["Escáner", 950],
  ["Lata de aerosol", 500],
];
export const offences = [
  ["T01", "Exceso de velocidad", 200, 0],
  ["T02", "Semáforo en rojo", 300, 0],
  ["T03", "Estacionamiento indebido", 120, 0],
  ["T04", "Conducción sin licencia", 800, 0],
  ["T05", "Conducción temeraria", 1500, 5],
  ["T06", "Fuga de un control", 2000, 8],
  ["P01", "Hurto", 500, 3],
  ["P02", "Robo con violencia", 3000, 12],
  ["P03", "Sustracción de vehículo", 2000, 8],
  ["P04", "Daños a la propiedad", 700, 0],
  ["P05", "Allanamiento", 1000, 5],
  ["P06", "Atraco a entidad bancaria", 6000, 20],
  ["S01", "Desobediencia", 400, 0],
  ["S02", "Resistencia a la autoridad", 1000, 5],
  ["S03", "Agresión", 1800, 8],
  ["S04", "Tenencia ilícita de armas", 2500, 10],
  ["S05", "Suplantación de autoridad", 1500, 6],
  ["S06", "Secuestro", 5000, 18],
];
const installation = "91cb4827-d04e-4192-a2ac-41088f217385";
export async function provision(db) {
  return city(db, async (q) => {
    await q("select id from control for update");
    if ((await q("select id from audit where id=$1", [installation])).length)
      return;
    const before = Number(
      (await q("select balance from accounts where id=1 and kind='Estado'"))[0]
        .balance,
    );
    const total = 5000000000000;
    if (before > total)
      throw Error(
        "La Tesorería supera la dotación inicial. Revisar antes de migrar.",
      );
    await q(
      "insert into audit(id,action,reason,changes) values($1,'Sistema/dotación','Apertura de la Tesorería SBRP',$2)",
      [installation, JSON.stringify([{ id: 1, before, after: total }])],
    );
    if (before !== total) {
      await q("update accounts set balance=$1 where id=1", [total]);
      await q(
        "insert into movements(op,dst,amount,title) values($1,1,$2,'Dotación inicial del Estado')",
        [installation, total - before],
      );
    }
    const add = (kind, title, price, data = {}, status = "Activo") =>
      q(
        "insert into records(kind,a,title,amount,data,status) select $1,1,$2,$3,$4,$5 where not exists (select from records where kind=$1 and lower(title)=lower($2))",
        [kind, title, price * 100, JSON.stringify(data), status],
      );
    for (const [name, price] of tools)
      await add("Producto", name, price, {
        categoría: "Herramientas",
        stock: 100,
      });
    for (const [frame, year, model, price] of vehicles)
      await add("Modelo", model + (year ? " · " + year : ""), price, {
        categoría: "Vehículos",
        stock: 25,
        imagen: frame ? "/assets/auto-" + frame + ".jpg" : "",
      });
    for (const [name, value] of [
      ["Licencia de conducir", 1000],
      ["Licencia de armas", 1500],
    ])
      await add("Permiso", name, value);
    for (const [type, price] of [
      ["Casa pequeña", 100000],
      ["Casa mediana", 250000],
      ["Casa grande", 500000],
      ["Mansión", 1000000],
    ]) {
      for (const [i, zone] of [
        "River City",
        "Springfield",
        "Fairview",
      ].entries())
        await add(
          "Vivienda",
          type + " · " + zone,
          price,
          {
            zona: zone,
            tipo: type,
            referencia: "SBRP-" + (i + 1) + "-" + price / 1000,
          },
          "Disponible",
        );
    }
    for (const [code, title, price, minutes] of offences)
      await add(
        "Norma IC",
        title,
        price,
        { artículo: code, minutos: minutes },
        "Provisional",
      );
    for (const name of [
      "Mossos d'Esquadra",
      "Guardia Urbana de Barcelona",
      "Cuerpo Nacional de Policía",
      "Emergencias sanitarias",
      "Bomberos",
    ])
      await q(
        "insert into accounts(kind,name) select 'Organismo',$1 where not exists(select from accounts where name=$1 and kind='Organismo')",
        [name],
      );
  });
}
