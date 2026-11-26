# UP RENT planer logistike

Planer raspoređuje odabrane naloge za prijevoz strojeva na odabrane kamione i određuje redoslijed stajanja za svako vozilo.

- Dodaj, pregledaj, uredi i briši transportne naloge, strojeve, lokacije i vozila.
- Odaberi naloge i kamione te pokreni planiranje odmah ili odaberi datum i vrijeme početka.
- Pregledaj stvarne lokacije i Googleove cestovne rute na Google karti. Lokalni model prikazuje se na 2D dijagramu. Odaberi lokaciju za vremena stajanja i očekivani završetak utovara ili istovara.
- Pregledaj ili ponovno izračunaj nespremljeni plan. Pri spremanju mu zadaj naziv, a spremljeni plan otvori ili obriši u povijesti.
- Izvezi PDF iz nespremljenog pregleda, spremljenog rezultata ili povijesti. Izvještaj uključuje rute, predviđena vremena i razloge za nedodijeljene naloge.
- Biraj između hrvatskog i engleskog jezika te svijetlog i tamnog prikaza. Aplikacija pamti je li bočna navigacija na računalu otvorena ili sažeta.

## Kratak opis optimizacijske logike

**Googleov način rada** koristi GPS koordinate i cestovnu mrežu. Prioriteti su redom broj izvršenih naloga, broj odabranih kamiona koji prevoze barem jedan stroj i najkraća ukupna kilometraža među takvim rasporedima.

**Lokalni način rada** koristi sljedeću heuristiku.

1. Algoritam iz koordinata računa euklidske udaljenosti i sastavlja nekoliko početnih rasporeda. Za svaki nalog traži izvediva mjesta za preuzimanje i isporuku u ruti istog kamiona. Prednost daje nalozima s manje izvedivih mogućnosti.
2. Zatim pokušava poboljšati rasporede premještanjem i zamjenom naloga. Pri svakoj promjeni provjerava redoslijed preuzimanja i isporuke, nosivost, broj strojeva na vozilu i ograničenje od devet sati vožnje s povratkom u bazu.
3. Među pronađenim planovima bira onaj s **najviše izvršenih naloga**. Ako ih je jednako, prednost imaju **više aktivnih kamiona**, a zatim **kraća ukupna udaljenost**.

Pretraga ima ograničen broj pokušaja. Algoritam vraća najbolje pronađeno rješenje, neovisno provjerava njegovu izvedivost i navodi razloge za nedodijeljene naloge. [Detaljan opis optimizacije](#optimizacija)

## Kako pokrenuti aplikaciju

Za pokretanje koristi Node.js 24 (najmanje 24.11), **pnpm 10.33.0** i pokrenut PostgreSQL s bazom za aplikaciju. Podržane verzije Node.js-a deklarirane su u `package.json`.

Naredba `pnpm install --frozen-lockfile` instalira ovisnosti iz `pnpm-lock.yaml`. Web koristi React 19.3.1 i Vite 8.3.8, a mobilna aplikacija Expo SDK 58, React Native 0.88 i React 19.3.0. Pokreni naredbe iz korijena projekta. Ako PowerShell blokira skriptu `pnpm`, koristi `pnpm.cmd`.

### Prvo pokretanje

1. U Windows PowerShellu pripremi `.env`.

   ```powershell
   if (-not (Test-Path .env)) { Copy-Item .env.example .env }
   ```

   Na macOS-u ili Linuxu koristi `[ -f .env ] || cp .env.example .env`.

2. U `.env` postavi `DATABASE_URL` s korisničkim imenom, lozinkom i nazivom svoje PostgreSQL baze. Za lokalnu bazu primjer je `postgresql://KORISNIK:LOZINKA@localhost:5432/NAZIV_BAZE`. Posebne znakove u lozinci URL-kodiraj, primjerice `@` kao `%40`.

3. Instaliraj pakete, pripremi tablice i učitaj demo podatke.

   ```powershell
   pnpm install --frozen-lockfile
   pnpm run db:migrate
   pnpm run db:seed
   ```

### Pokreni aplikaciju

Dok PostgreSQL radi, iz korijena projekta jednom naredbom pokreni API, web i Expo za mobilnu aplikaciju.

```powershell
pnpm dev:all
```

Otvori [lokalni planer](https://localhost:5173/) i klikni **Registriraj se** za izradu računa. Za pristup s mobitela slijedi [upute za mobilnu aplikaciju](#pokreni-mobilnu-aplikaciju). Sve tri usluge zaustavi s `Ctrl+C`.

Za rad samo s webom i API-jem pokreni `pnpm dev`.

<details>
<summary>Dodatne mogućnosti pokretanja</summary>

**PostgreSQL preko Dockera.** U `.env` upiši Compose adresu iz [`.env.example`](.env.example) koja koristi port `54328`. Prije migracija pokreni `pnpm run db:up`.

**Demo prijava.** Nakon migracija pokreni `pnpm run db:seed:admin`. Korisničko ime i lozinka su `admin`. Naredba je namijenjena lokalnom razvoju i čuva postojeći račun s tim imenom.

**Odvojeno pokretanje.** Pokreni svaku naredbu u zasebnom terminalu.

```powershell
# Terminal 1 - API
pnpm --filter @up-rent/api dev

# Terminal 2 - korisničko sučelje
pnpm --filter @up-rent/web dev
```

[Provjera rada API-ja](http://localhost:3001/api/health) dostupna je na zadanom portu `3001`.
</details>

<details>
<summary>Lokalni HTTPS i postavljanje na poslužitelj</summary>

Vite poslužuje sučelje preko HTTPS-a i prosljeđuje `/api` lokalnom Express poslužitelju. Za lokalni razvoj zadrži `VITE_API_BASE_URL=/api` i zadane vrijednosti u `APP_ORIGINS`.

Vite po zadanom koristi samopotpisani certifikat. Ako preglednik upozori na certifikat, postavi pouzdani localhost certifikat i ključ kroz `TLS_CERT_FILE` i `TLS_KEY_FILE` u `.env`. Putanje su relativne u odnosu na korijen projekta. Za šifrirani ključ postavi i `TLS_KEY_PASSPHRASE`. Na Windowsu s .NET SDK-om možeš izvesti razvojni certifikat ovako.

```powershell
New-Item -ItemType Directory -Force .certs | Out-Null
dotnet dev-certs https --trust
dotnet dev-certs https --export-path .certs/localhost.pem --format PEM --password '<odaberi lozinku za razvojni ključ>'
```

Nakon postavljanja TLS vrijednosti ponovno pokreni Vite. [Microsoftove upute za razvojne certifikate](https://learn.microsoft.com/en-us/dotnet/core/tools/dotnet-dev-certs)

Pri postavljanju na poslužitelj posluži `index.html` za rute sučelja poput `/planer` i `/povijest`. Zasebno posluži `/api` i statičke datoteke. Stare poveznice s `/#/` preusmjeravaju se na odgovarajuće rute. Ako HTTPS obrađuje zaseban posrednički poslužitelj, u `APP_ORIGINS` upiši javno HTTPS ishodište. Postavi lokalni posrednički poslužitelj tako da prepisuje zaglavlja `X-Forwarded-Proto` i `X-Forwarded-For`, a Express ostavi na lokalnoj adresi `127.0.0.1`. Spremi `.env` i certifikate na putanje koje Git ignorira.

</details>

### Pokreni mobilnu aplikaciju

1. Pokreni PostgreSQL prema gornjim uputama.
2. Za Expo Go na mobitelu spoji računalo i mobitel na istu pouzdanu lokalnu mrežu. U korijenski `.env` upiši `MOBILE_DEV_HTTP_HOST=192.168.1.100`, a u `apps/mobile/.env` upiši `EXPO_PUBLIC_API_URL=http://192.168.1.100:3001/api`. Na oba mjesta zamijeni primjer IP adresom računala (na Windowsu je prikazuje `ipconfig`). Nakon promjene ponovno pokreni razvojni poslužitelj. HTTP šalje podatke za prijavu bez šifriranja. Za produkciju postavi HTTPS adresu API-ja.
3. Ako si već pokrenuo `pnpm dev:all`, Expo je spreman. Ako API pokrećeš zasebno, pokreni još `pnpm dev:mobile`. Otvori aplikaciju u Expo Go koji podržava SDK 58 ili u razvojnoj verziji aplikacije za Android ili iOS.

Nakon izmjena u zajedničkim paketima možeš provjeriti sastavlja li Metro aplikaciju za obje platforme naredbom `pnpm --filter @up-rent/mobile exec expo export --platform ios --platform android` iz korijena projekta.

Mobilna i web aplikacija dijele katalog, optimizator i spremljene planove. Mobilna aplikacija koristi rute `/api/mobile` i pristupne tokene te čuva token za obnovu u Expo SecureStoreu. Web koristi sesijske kolačiće preko `/api`. Mobilni PDF možeš podijeliti iz rezultata i povijesti.

Na mobitelu otvori **Pregled** za Google kartu lokacija i kapacitete vozila. Za cestovni plan otvori **Planer ruta**, odaberi **Google · pokreni izračun uz potrošnju kvote**, označi naloge i kamione te odaberi vrijeme polaska. Gumb na dnu pokreće izračun. U rezultatu možeš uključiti ili sakriti trasu pojedinog kamiona i dodirnuti lokaciju za pregled vremena i radnji. Opcija **Google · provjeri model** služi za provjeru ulaznih podataka prije izračuna.

Na prijavljenim mobilnim ekranima dodirni ikonu računa u gornjem desnom kutu za jezik, tamni način i odjavu. Pri brisanju zapisa ili spremljenog plana mobilna aplikacija prikazuje potvrdu i obavijest o ishodu. Ako brisanje nije moguće, u obavijesti se prikazuje razlog.

### Vozila i vozači

U web pregledu logistike svako vozilo ima svoju karticu s nosivošću, visinom, ograničenjem broja strojeva i dodijeljenim vozačima. Na širem zaslonu kartice se prikazuju jedna uz drugu.

Kartice **Nalozi**, **Strojevi**, **Lokacije** i **Vozači** prikazuju do 10 zapisa po stranici. Za vozila A, B i C web i mobilni katalog sadrže ilustrativne fotografije s Wikimedia Commonsa, uz autora, izvor i licencu. Male fotografije prikazuju se i uz naziv vozila u rezultatima. Na lokalnom webu pokrenutom u razvojnom načinu možeš preko **Dodaj sliku** učitati vlastitu JPEG, PNG ili WebP fotografiju do 5 MB. Datoteka se sprema u lokalni PostgreSQL i prikazuje u mobilnoj aplikaciji kad je ona spojena na lokalni razvojni API. Uklanjanjem vlastite slike za vozila A, B i C vraća se ogledna fotografija.

U pregledu otvori **Vozači** za dodavanje, uređivanje i brisanje vozača. Za svakoga unesi dnevnu dostupnost u polja **Dostupan od** i **Dostupan do**. U obrascu vozila možeš odabrati više vozača, a isti vozač može biti na popisu više vozila. Brisanje vozača uklanja njegove dodjele.

Kad barem jedno odabrano vozilo ima dodijeljene vozače, planer prije Googleova izračuna pokušava pokriti što više vozila različitim dostupnim vozačima. U jednom planu vozač može voziti jednu rutu. U rezultatu se prikazuju odabrani vozač i zamjene čija dostupnost pokriva cijelu rutu. Ako nijedan dodijeljeni vozač nije dostupan, planer prijavljuje razlog prije slanja Googleu. U planu bez dodjela prikazuje oznaku **Bez vozača**.

Vozilo ima polja za dimenzije vozila i platforme, ukupnu masu s teretom, opremu, raspoloživost, pravilo pauze i troškove. Duljina iznad 100 m odbija se kao nevaljan unos. Početni podaci uključuju tri demo vozača s primjerima vremena vožnje.

Googleov način rada koristi raspoloživost vozila i dostupnost dodijeljenog vozača u vremenskoj zoni Europe/Zagreb. Limit vožnje po vozilu iznosi najviše devet sati, a u kraćem raspoloživom terminu ograničen je njegovim trajanjem. Razmak između pauza obuhvaća ukupno vrijeme rada, uključujući vožnju, utovar i istovar. Troškovi po kilometru i satu utječu na izbor rasporeda među dostupnim vozilima. Na stroju možeš navesti transportne dimenzije i potrebnu opremu. Backend na temelju tih podataka ograničava nalog na vozila s prikladnom platformom i opremom.

Visina i ukupna masa vozila čuvaju se u katalogu. Googleovo usmjeravanje za velika vozila prema cestovnim ograničenjima dostupno je samo na području 48 susjednih saveznih država SAD-a. Za optimizacije u Hrvatskoj Google koristi standardnu cestovnu mrežu. [Googleovo usmjeravanje za velika vozila](https://developers.google.com/maps/tt/route-optimization/experimental/truck-routing/make-request)

### Google karte i cestovna optimizacija

Otvori **Analitika** na webu ili mobitelu za mjesečni pregled Google izračuna, rezervirane naloge i procjenu troška po zahtjevu. Spremljeni planovi povezani su sa svojim zahtjevom, a izračuni koji nisu spremljeni također ostaju evidentirani. Za razdoblje prije uvođenja analitike prikazuje se samo ranije zabilježena ukupna kvota.

Na dnu Analitike nalazi se okvirna mjesečna procjena za 10 vozila prema trenutačnom broju naloga. Pretpostavlja jedan zajednički izračun dnevno kroz 22 radna dana i dostupnu besplatnu kvotu za Google Fleet Routing.

Lokalni limit aplikacije iznosi 900 naloga mjesečno. Aplikacija blokira zahtjev koji prelazi taj limit prije slanja Googleu. Prema javnom cjeniku početna cijena iznad Googleove besplatne kvote iznosi 0,01 USD po nalogu za jedno vozilo i 0,03 USD za dva ili više vozila. Procjena koristi naloge poslane iz ove aplikacije i izuzima izričito ignorirane naloge. Ostali projekti, prikazi karata, porezi i popusti vidljivi su na stvarnom računu u Google Cloud Billingu. [Googleov cjenik po SKU-u](https://developers.google.com/maps/billing-and-pricing/pricing#routes-prices-lists)

U rezultatu optimizacije ili spremljenom planu možeš uz svaki kamion otvoriti njegovu rutu u Google Mapsu ako sva stajanja imaju GPS koordinate. Poveznice prenose redoslijed stajanja i povratak u bazu. Dulje se rute prikazuju u numeriranim dijelovima. Ako na mobitelu nemaš instaliran Google Maps, upotrijebi **Dijelovi za mobilni preglednik** kad je ta opcija prikazana. Google Maps izračunava cestovnu trasu između tih stajanja pri otvaranju. [Otvaranje ruta u Google Mapsu](https://developers.google.com/maps/documentation/urls/get-started#directions-action)

Na dnu pregleda novog Google izračuna otvori **Odgovor Google API-ja (JSON)** za cijelo tijelo odgovora, uključujući rute i nedodijeljene naloge koje je Google vratio. Odjeljak je dostupan na webu i mobitelu dok je pregled aktivan. Spremanjem plana u povijest pohranjuju se podaci plana.

Googleov izračun koristi prometnu prognozu za odabrani termin (`considerRoadTraffic`). Na vrhu rezultata web i mobilna aplikacija prikazuju procijenjeno vrijeme vožnje, upozorenje za kamione čiji je raspored ugrožen prometom i broj dionica bez prometnih podataka. Prognoza se sprema zajedno s optimizacijom. Pri otvaranju povijesti prikazuje se procjena iz trenutka izračuna. [Podaci o prometu po ruti i dionici](https://developers.google.com/maps/documentation/route-optimization/reference/rest/v1/ShipmentRoute)

Na početnom pregledu **Raspored lokacija** prikazuje Google kartu s GPS oznakama. Žuta oznaka predstavlja bazu. Odaberi lokaciju za zračnu udaljenost do baze i ostalih lokacija. Za dodavanje otvori **Pregled → Lokacije → Nova lokacija**, unesi oznaku i naziv te klikni mjesto na karti ili upiši geografsku širinu i dužinu. **Spremi** upisuje lokaciju u PostgreSQL. Lokaciju možeš odmah koristiti za preuzimanje ili isporuku.

Kada u planeru odabereš Google, backend šalje GPS koordinate odabranih naloga i baze izravno Googleovu optimizatoru. Google dodjeljuje naloge, bira slijed stajanja i vraća udaljenosti, vremena vožnje te cestovne trase. Svako aktivno vozilo kreće iz baze i završava u bazi. Model uzima u obzir nosivost, broj strojeva, 20 minuta za svaku radnju i najviše devet sati vožnje. Pri jednakom broju izvršenih naloga prednost ima raspored s više aktivnih kamiona, čak i kada je ukupna ruta dulja. Kamion može ostati u bazi, primjerice ako je naloga manje nego kamiona ili ako svi strojevi premašuju njegovu nosivost.

1. U Google Cloud projektu poveži naplatu i uključi **Route Optimization API**. Identitetu backenda dodijeli ulogu **Route Optimization Editor** i dozvolu za korištenje usluga projekta (`serviceusage.services.use`). Za razvoj s Google Cloud CLI-jem pokreni `gcloud auth application-default login`. U produkciji koristi servisni identitet poslužitelja. [Postavljanje projekta i pristupa](https://developers.google.com/maps/documentation/route-optimization/cloud-setup)
2. U korijenski `.env` dodaj `GOOGLE_ROUTE_PROJECT_ID=ID_PROJEKTA`, pokreni `pnpm db:migrate` i ponovno pokreni `pnpm dev:all`. Za prikaz karte na webu i mobitelu uključi i **Maps JavaScript API** i **Routes API**. Dodaj preglednički ključ kao `GOOGLE_MAPS_BROWSER_KEY` u isti `.env`. Ograniči ga na ta dva API-ja i dopuštene web-adrese (web origin te adresu API-ja koju otvara mobilni WebView). Kod promjene LAN adrese ažuriraj dopuštenu adresu. Vjerodajnice za sam izračun ostaju na backendu.
3. Odaberi **Google · provjeri model besplatno**. Server šalje `VALIDATE_ONLY`, a planer prikazuje ishod provjere.
4. Za stvarni izračun dodatno postavi `GOOGLE_ROUTE_ENABLE_SOLVE=true`, ponovno pokreni API i odaberi **Google · pokreni izračun uz potrošnju kvote**. Dobiveni rezultat možeš pregledati i ručno spremiti.

U pregledu rezultata karta prikazuje trasu iz upravo izvršenog izračuna. Prilikom otvaranja spremljenog plana karta traži aktualnu cestovnu geometriju za spremljeni redoslijed stajanja. Izvorna kilometraža i vremena ostaju iz spremljenog izračuna. Učitavanje dinamičke karte i dohvat geometrije Google obračunava zasebno od optimizacije. [Naplata Google karata](https://developers.google.com/maps/billing-and-pricing/pricing)

Na Google karti rezultata svaki aktivni kamion ima svoju boju. Istu boju vidiš u legendi i uz naziv kamiona u rezultatima. Kad više kamiona dijeli cestu, klikni ili dodirni kamion u legendi da sakriješ ili ponovno prikažeš njegovu trasu. Promjena vidljivosti ne pokreće Googleov izračun.

Web i mobitel dijele mjesečni limit od **900 poslanih naloga** u PostgreSQL-u. Backend prije svakog stvarnog zahtjeva rezervira cijelu količinu i odbija zahtjev koji bi prekoračio limit. Svako ponovno pokretanje troši novu rezervaciju. Ako nakon slanja dođe do prekida veze, rezervacija ostaje jer ishod naplate može biti nepoznat. Provjera modela, spremanje i pregled povijesti ne troše rezervacije. Limit obuhvaća pozive ove instalacije, a Google naplatu obračunava na razini računa. [Googleova pravila obračuna](https://developers.google.com/maps/documentation/route-optimization/usage-and-billing)

## Početni podaci

Naredba `db:seed` učitava **3 kamiona**, **11 strojeva**, **15 lokacija** uključujući bazu `L0` i **13 transportnih naloga**. Stroj iz naloga `N15` teži više od nosivosti svakog kamiona. U lokalnom modelu samostalna vožnja za nalog `N16` do lokacije `L10` s povratkom u bazu prelazi devet sati. Katalog zadržava stariji nalog `N11` s preuzimanjem i isporukom na istoj lokaciji. Pri unosu novog naloga ili izmjeni postojećeg lokacije preuzimanja i isporuke moraju se razlikovati.

U novoj bazi s početnim podacima odabir svih naloga i kamiona uz zadane postavke pretrage daje djelomičan plan. Sva tri kamiona zajedno izvršavaju **11 od 13 naloga** na ukupno **218,1 km**, a `N15` i `N16` ostaju nedodijeljeni.

Ponovno učitavanje vraća početne zapise prema njihovim oznakama, uključujući oznaku baze. PostgreSQL dodjeljuje nove oznake naloga nakon postojećih. Dodatni zapisi u katalogu, korisnički računi i spremljeni planovi ostaju sačuvani. Nova baza kreće s praznom poviješću optimizacija, a lokalni demo račun dodaje se zasebnom naredbom.

## Struktura projekta

Ovo je **monorepo** s pnpm radnim prostorima u `pnpm-workspace.yaml`. Web, mobilna aplikacija i API imaju zasebne pakete pod `apps/`. Paketi pod `packages/` povezuju se putem `workspace:*`. Web i mobilna aplikacija dijele API klijent, tipove, prijevode i oblikovanje rezultata.

| Mapa                  | Namjena                                                                                  |
| --------------------- | ---------------------------------------------------------------------------------------- |
| `apps/web`            | React, TypeScript, Vite, Ant Design, Tailwind CSS, TanStack Query, i18next i izvoz u PDF |
| `apps/mobile`         | Expo SDK 58, React Native i Expo Router za Android i iOS                                 |
| `packages/api-client` | Zajednički HTTP klijent i upiti za katalog, optimizacije i povijest                      |
| `apps/api`            | Node.js i Express REST API, provjera podataka pomoću Zoda, autentikacija i planiranje    |
| `packages/shared`     | Zajednički tipovi i sheme, zadana pravila i izvorni probni podaci s dva kamiona          |
| `packages/optimizer`  | Pretraga u TypeScriptu, simulacija ruta i neovisna provjera rješenja                     |
| `packages/database`   | Pristup PostgreSQL-u putem Prisme, verzionirane migracije i svi demo podaci              |

Rute React Routera definirane su u `apps/web/src/routes/`, a komponente sučelja podijeljene su po funkcionalnosti u `components/`. Prijava i registracija imaju zasebne komponente. Mrežni zahtjevi su u `api/`, React hookovi u `hooks/`, pomoćne funkcije u `utils/`, postavke pružatelja konteksta u `providers/`, a prijevodi u `locales/`.

Poslužitelj se pokreće iz `apps/api/src/server.ts`. Express rute iz `app.ts` pozivaju servise iz `services/`, koji pristupaju bazi preko Prisma repozitorija u `repositories/`. Poslužitelj učitava `DATABASE_URL` i uspostavlja vezu s PostgreSQL-om pomoću `PrismaClient` i `@prisma/adapter-pg`. Preglednik razmjenjuje JSON podatke preko ruta pod prefiksom `/api`.

API za svaku optimizaciju čita jednu dosljednu snimku kataloga u transakciji s razinom izolacije `REPEATABLE READ`. Plan, rute, stajanja, radnje i nedodijeljeni nalozi spremaju se jednim ugniježđenim upisom kroz Prismu. Snimka izvornih oznaka, koordinata, kapaciteta vozila, referenci na naloge i pravila omogućuje pregled spremljenog plana i nakon izmjena kataloga. Udaljenosti se u PostgreSQL-u spremaju kao cijeli brojevi u desetinkama kilometra.

## Optimizacija

1. Algoritam provjerava katalog, koordinate i veze među zapisima te potvrđuje da postoji točno jedna baza. Unaprijed računa i zaokružuje euklidske udaljenosti između svih lokacija.
2. Svaki kamion polazi iz baze. Algoritam ispituje gdje može umetnuti preuzimanje i kasniju isporuku svakog naloga dok ne potroši predviđeni broj provjera. Za svaku moguću rutu simulira radnje, promjene tereta, vožnju i povratak u bazu.
3. Pohlepni algoritam daje prednost nalozima koji imaju manje izvedivih mjesta u ruti ili manje vozila koja ih mogu prevesti. Pravilo poznato kao `regret-2` uspoređuje trošak najboljeg i drugog najboljeg umetanja. Pri dodatnim pokretanjima algoritam bira među boljim kandidatima pomoću ponovljivog pseudoslučajnog odabira.
4. Lokalne promjene premještaju parove preuzimanja i isporuke unutar rute ili među kamionima te razmjenjuju parove između vozila. Nakon promjene algoritam ponovno pokušava umetnuti preostale naloge. Planove uspoređuje prema broju izvršenih naloga, broju aktivnih kamiona pa prema ukupnoj udaljenosti.
5. Prije vraćanja rezultata neovisna provjera ponovno prolazi kroz najbolji plan. Provjerava dodjelu naloga vozilima, redoslijed stajanja i radnji, teret, izračun vremena i udaljenosti, polazak i povratak u bazu te status svakog ulaznog naloga.

Rezultat je **najbolje pronađeno rješenje** unutar zadanog broja krugova i provjerenih kandidata. Globalna optimalnost ostaje nedokazana. Djelomičan plan navodi razlog za svaki nedodijeljeni nalog. Prevelika masa znači da stroj premašuje nosivost svih odabranih vozila. Razlog vezan uz vrijeme vožnje opisuje prekoračenje na samostalnoj povratnoj ruti i ishod pretrage rasporeda. Ostali razlozi opisuju što je pretraga uspjela pronaći.

Svaka dionica zaokružuje se na 0,1 km prije zbrajanja. Model koristi prosječnu brzinu od 60 km/h i ograničenje od 540 minuta vožnje po kamionu, uključujući povratak u bazu. Svaki utovar i istovar dodaju po 20 minuta ukupnom vremenu rada. Uzastopne radnje na istoj lokaciji čine jedno stajanje, uz prikaz tereta i vremena završetka svake radnje. Kamion bez dodijeljenih naloga ima samo jedno stajanje u bazi s udaljenošću od 0 km. Svaki nalog predstavlja zasebnu jedinicu tereta.

## REST API

`GET /api/health` je javno dostupan. Web i produkcijski mobilni API zahtijevaju HTTPS. Lokalni razvojni poslužitelj dopušta HTTP za `/api/mobile` na adresi postavljenoj kroz `MOBILE_DEV_HTTP_HOST` za uređaje s privatnom IPv4 adresom. Za web zahtjeve koji mijenjaju podatke zaglavlje `Origin` mora odgovarati dopuštenom ishodištu, a za planiranje je potrebna prijava.

| Metoda | Putanja              | Namjena                                                                   |
| ------ | -------------------- | ------------------------------------------------------------------------- |
| POST   | `/api/auth/register` | Stvara račun i pokreće sesiju pomoću korisničkog imena i lozinke u JSON-u |
| POST   | `/api/auth/login`    | Pokreće sesiju pomoću korisničkog imena i lozinke u JSON-u                |
| GET    | `/api/auth/me`       | Vraća identifikator i korisničko ime prijavljenog korisnika               |
| POST   | `/api/auth/refresh`  | Izdaje nove kolačiće za pristup i obnovu sesije                           |
| POST   | `/api/auth/logout`   | Poništava sesiju i briše kolačiće                                         |

Pristupni token vrijedi do 15 minuta. Sesija se može obnavljati do sedam dana od prijave. Kolačići vrijede samo za poslužitelj koji ih je izdao te koriste atribute `Secure`, `HttpOnly` i `SameSite=Strict`. PostgreSQL pohranjuje sažetke tokena izračunate algoritmom SHA-256 i sažetke lozinki izračunate algoritmom scrypt sa slučajnom soli. Poslužitelj u memoriji ograničava učestalost zahtjeva za prijavu i registraciju. [OWASP-ove smjernice za pohranu lozinki](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

| Metoda | Putanja                               | Namjena                                                                                                  |
| ------ | ------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| GET    | `/api/health`                         | Provjerava radi li proces API-ja                                                                         |
| GET    | `/api/vehicles`                       | Dohvaća vozila i njihove kapacitete                                                                      |
| GET    | `/api/machines`                       | Dohvaća strojeve i njihove mase                                                                          |
| GET    | `/api/locations`                      | Dohvaća koordinate lokacija i oznaku baze                                                                |
| GET    | `/api/orders`                         | Dohvaća naloge, strojeve i lokacije preuzimanja i isporuke                                               |
| POST   | `/api/optimization-runs`              | Izračunava i odmah sprema plan s ulaznim podacima, rutama, vremenima i dijagnostikom                     |
| GET    | `/api/optimization-runs`              | Dohvaća sažetke spremljenih planova, od najnovijeg prema najstarijem                                     |
| GET    | `/api/optimization-runs/:id`          | Dohvaća sve pojedinosti spremljenog plana                                                                |
| DELETE | `/api/optimization-runs/:id`          | Briše spremljeni plan i njegove rute, stajanja, radnje i nedodijeljene naloge. Vraća `{ "data": null }`. |
| POST   | `/api/optimization-previews`          | Izračunava privatni pregled plana prema istim ulaznim podacima kao izravno spremanje                     |
| GET    | `/api/optimization-previews/:id`      | Dohvaća nespremljeni pregled                                                                             |
| POST   | `/api/optimization-previews/:id/save` | Sprema pregledani plan u povijest                                                                        |

Planer stvara preglede u memoriji i sprema ih na zahtjev. U memoriji može biti najviše 100 pregleda, a svaki vrijedi do 30 minuta. Izravan POST na `/api/optimization-runs` odmah sprema izračunati plan.

Obje rute za izračun prihvaćaju neobavezno polje `plannedStartAt` u formatu ISO 8601 s vremenskim pomakom. Ako polje izostane, poslužitelj uzima trenutak pokretanja izračuna. Pri spremanju pregleda planirani početak se zadržava. Planer prikazuje dolazak, odlazak, zadržavanje na lokaciji i očekivani završetak svakog preuzimanja i isporuke u vremenskoj zoni preglednika. Kada termin pada na kasniji datum, prikazuje se i datum.

Rute `/api/orders`, `/api/machines`, `/api/locations` i `/api/vehicles` prihvaćaju POST za stvaranje zapisa. Za dohvat zapisa metodom GET, zamjenu cijelog zapisa metodom PUT ili brisanje metodom DELETE dodaj URL-kodiranu oznaku zapisa na kraj putanje.

- Pri upisu naloga šalju se `machineCode`, `pickupLocationCode` i `deliveryLocationCode`.
- Pri upisu stroja šalju se `code` i `weightKg`.
- Pri upisu GPS lokacije šalju se `code`, `name`, `latitude`, `longitude` i `isBase`. Lokalni planer i dalje prihvaća par `xKm` i `yKm`.
- Pri upisu vozila šalju se `code`, `name`, `maxPayloadKg`, `maxMachineCount` i neobavezna pozitivna visina `heightM` u metrima. U obrascu **Novo vozilo** ili **Uredi** možeš unijeti izmjerenu visinu. Demo visine za A, B i C iznose 3,20 m, 3,85 m i 3,50 m. Visina služi za evidenciju, a provjera prolaznosti ispod mostova i kroz tunele ostaje izvan modela.

Označavanje nove lokacije kao baze zamjenjuje prethodnu bazu. Pokušaj brisanja aktivne baze ili stroja ili lokacije koje koristi nalog vraća HTTP 409. Uspješno brisanje vraća `{ "data": null }`. Spremljeni planovi zadržavaju snimku kataloga nakon izmjena i brisanja. Za pokretanje optimizacije potrebno je barem jedno vozilo.

POST na `/api/optimization-runs` ili `/api/optimization-previews` prihvaća zahtjev bez tijela ili JSON objekt s neobaveznim cjelobrojnim postavkama. Za ograničavanje odabira pošalji neprazan niz `orderCodes` ili `vehicleCodes`. Izostavljanje niza uključuje sve trenutačne zapise te vrste. Spremanje pregleda na `/api/optimization-previews/:id/save` zahtijeva JSON polje `name` od 1 do 120 znakova nakon uklanjanja razmaka s početka i kraja.

Zadane su vrijednosti `seed: 42`, `maxIterations: 12` (krugovi lokalne pretrage), `starts: 6` i `maxEvaluations: 75000`. Gornja granica broja provjera kandidata iznosi 300 000. Uspješan POST vraća HTTP 201 i `{ "data": { ... } }`. Polje `data.status` označava potpun (`COMPLETE`) ili djelomičan (`PARTIAL`) plan, a `data.unassignedOrders` navodi nedodijeljene naloge. Pogreške vraćaju `{ "error": { "code": "...", "message": "...", "details": ... } }` s odgovarajućim HTTP statusom.

```powershell
$origin = 'https://localhost:5173'
$headers = @{ Origin = $origin }
$account = Get-Credential -Message 'Unesi korisničko ime i lozinku za planer'
$credentials = @{
  username = $account.UserName
  password = $account.GetNetworkCredential().Password
} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "$origin/api/auth/login" -Headers $headers `
  -ContentType application/json -Body $credentials -SessionVariable planner
$plan = Invoke-RestMethod -Method Post -Uri "$origin/api/optimization-runs" -Headers $headers `
  -ContentType application/json -Body '{"seed":42}' -WebSession $planner
$plan.data | Select-Object status, completedOrderCount, totalDistanceKm
Invoke-RestMethod "$origin/api/optimization-runs/$($plan.data.id)" -WebSession $planner
```

## Provjere i demonstracija

### Pokretanje testova

Naredbe pokreni iz korijena projekta nakon instalacije paketa. Za testove PostgreSQL može biti ugašen.

```powershell
# Svi testovi
pnpm test

# Naziv, rezultat i trajanje svakog testa
pnpm test --reporter=verbose

# Samo testovi poslovnih ograničenja ruta
pnpm test --reporter=verbose -t "route constraints"
```

### Ostale provjere

```bash
pnpm run format:check
pnpm run lint
pnpm run typecheck
pnpm run build
```

Naredba `pnpm run format` oblikuje kod pomoću Prettiera. Vitest pokreće testove izračuna ruta i neovisne provjere plana te testove API-ja koji koriste Supertest i probni repozitorij. Testovi provjeravaju ograničenja mase i broja strojeva, preuzimanje prije isporuke, prijevoz istim kamionom, prazne rute, povratak u bazu, ograničenje vožnje, zaokruživanje po dionici, više radnji na stajanju, dodjelu teških strojeva, obuhvat naloga, ponovljivost pretrage, lokalno poboljšanje plana, nevažeće reference i rad sa spremljenim planovima.

Za demonstraciju otvori katalog na stranici **Pregled**, a zatim odaberi naloge i kamione na stranici **Planer ruta**. Postavi datum i vrijeme početka te pokreni optimizaciju. Odaberi lokaciju na karti za prikaz očekivanog završetka radnji i provjeri razloge za nedodijeljene naloge. Spremi plan s nazivom, otvori ga iz **Povijesti** i preuzmi PDF.

Izgrađenu verziju API-ja pokreni naredbom `pnpm --filter @up-rent/api start`. Dok API radi, naredba `pnpm --filter @up-rent/web preview` lokalno poslužuje izgrađenu verziju sučelja.

## Ograničenja i upotreba umjetne inteligencije

Aplikacija modelira vožnju kartezijskim koordinatama i zadanom prosječnom brzinom. Koristi sinkronu heurističku pretragu s ograničenim brojem provjera. Prijavljeni korisnici dijele katalog i spremljene planove. Planer izračunava jedan raspored od odabranog početka, uz prijelaz vremena stajanja na sljedeći datum prema potrebi.

OpenAI Codex pomogao je pri izradi aplikacije, testova i dokumentacije. Provjera je uključila automatizirane testove poslovnih pravila i API-ja, statičke provjere, izgradnju produkcijske verzije i prolazak kroz aplikaciju u pregledniku. Migracije i ponovljeni unos početnih podataka provjereni su na lokalnom PostgreSQL-u 18. Zahtjevi prema pokrenutom API-ju potvrdili su spremanje potpunih i djelomičnih planova te dohvat snimki povijesnih podataka. Konfiguracija Docker Composea provjerena je naredbom `docker compose config --quiet`.

Za buduće izmjene evidentiraj korišteni AI alat, u čemu je pomogao i tko je rad neovisno provjerio.

Tehničke upute korištene pri izradi. [Postavljanje Prisme 7 s PostgreSQL-om](https://www.prisma.io/docs/v7/prisma-orm/quickstart/postgresql) · [Prilagodba teme u Ant Designu](https://ant.design/docs/react/customize-theme/)
