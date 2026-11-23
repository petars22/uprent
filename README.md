# UP RENT planer logistike

Planer raspoređuje odabrane naloge za prijevoz strojeva na odabrane kamione i određuje redoslijed stajanja za svako vozilo.

- Dodaj, pregledaj, uredi i briši transportne naloge, strojeve, lokacije i vozila.
- Odaberi naloge i kamione te pokreni planiranje odmah ili odaberi datum i vrijeme početka.
- Pregledaj rute na interaktivnoj 2D karti sa zumiranjem, pomicanjem, prikazom udaljenosti i očekivanim završetkom svakog utovara i istovara.
- Pregledaj ili ponovno izračunaj nespremljeni plan. Pri spremanju mu zadaj naziv, a spremljeni plan otvori ili obriši u povijesti.
- Izvezi PDF iz nespremljenog pregleda, spremljenog rezultata ili povijesti. Izvještaj uključuje rute, predviđena vremena i razloge za nedodijeljene naloge.
- Biraj između hrvatskog i engleskog jezika te svijetlog i tamnog prikaza. Aplikacija pamti je li bočna navigacija na računalu otvorena ili sažeta.

## Kratak opis optimizacijske logike

1. Algoritam iz koordinata računa euklidske udaljenosti i sastavlja nekoliko početnih rasporeda. Za svaki nalog traži izvediva mjesta za preuzimanje i isporuku u ruti istog kamiona. Prednost daje nalozima s manje izvedivih mogućnosti.
2. Zatim pokušava poboljšati rasporede premještanjem i zamjenom naloga. Pri svakoj promjeni provjerava redoslijed preuzimanja i isporuke, nosivost, broj strojeva na vozilu i ograničenje od devet sati vožnje s povratkom u bazu.
3. Među pronađenim planovima bira onaj s **najviše izvršenih naloga**. Ako ih je jednako, prednost imaju **više aktivnih kamiona**, a zatim **kraća ukupna udaljenost**.

Pretraga ima ograničen broj pokušaja. Algoritam vraća najbolje pronađeno rješenje, neovisno provjerava njegovu izvedivost i navodi razloge za nedodijeljene naloge. [Detaljan opis optimizacije](#optimizacija)

## Kako pokrenuti aplikaciju

Za pokretanje koristi **Node.js 24.13.0** s npm-om i pokrenut PostgreSQL s bazom za aplikaciju. Projekt u `package.json` podržava Node.js **22.18+**, **24.11+** ili **26.0+** unutar tih glavnih verzija. Trenutačnu verziju provjeri naredbom `node --version`.

Naredba `npm.cmd ci` instalira **React 19.3.1**, **React DOM 19.3.1**, **Vite 8.3.8** i ostale ovisnosti iz `package-lock.json`. Naredbe pokreni iz korijena projekta. Na macOS-u i Linuxu koristi `npm` umjesto `npm.cmd`.

### Prvo pokretanje

1. U Windows PowerShellu pripremi `.env`.

   ```powershell
   if (-not (Test-Path .env)) { Copy-Item .env.example .env }
   ```

   Na macOS-u ili Linuxu koristi `[ -f .env ] || cp .env.example .env`.

2. U `.env` postavi `DATABASE_URL` s korisničkim imenom, lozinkom i nazivom svoje PostgreSQL baze. Za lokalnu bazu primjer je `postgresql://KORISNIK:LOZINKA@localhost:5432/NAZIV_BAZE`. Posebne znakove u lozinci URL-kodiraj, primjerice `@` kao `%40`.

3. Instaliraj pakete, pripremi tablice i učitaj demo podatke.

   ```powershell
   npm.cmd ci
   npm.cmd run db:migrate
   npm.cmd run db:seed
   ```

### Pokreni aplikaciju

Dok PostgreSQL radi, ovom naredbom pokreni korisničko sučelje i API zajedno. Istu naredbu koristi pri svakom sljedećem pokretanju.

```powershell
npm.cmd run dev
```

Otvori [lokalni planer](https://localhost:5173/) i klikni **Registriraj se** za izradu računa.

<details>
<summary>Dodatne mogućnosti pokretanja</summary>

**PostgreSQL preko Dockera.** U `.env` upiši Compose adresu iz [`.env.example`](.env.example) koja koristi port `54328`. Prije migracija pokreni `npm.cmd run db:up`.

**Demo prijava.** Nakon migracija pokreni `npm.cmd run db:seed:admin`. Korisničko ime i lozinka su `admin`. Naredba je namijenjena lokalnom razvoju i čuva postojeći račun s tim imenom.

**Odvojeno pokretanje.** Pokreni svaku naredbu u zasebnom terminalu.

```powershell
# Terminal 1 - API
npm.cmd run dev -w @up-rent/api

# Terminal 2 - korisničko sučelje
npm.cmd run dev -w @up-rent/web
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

## Početni podaci

Naredba `db:seed` učitava **3 kamiona**, **11 strojeva**, **11 lokacija** uključujući bazu `L0` i **13 transportnih naloga**. Stroj iz naloga `N15` teži više od nosivosti svakog kamiona. Samostalna vožnja za nalog `N16` do lokacije `L10` s povratkom u bazu prelazi devet sati. Katalog zadržava stariji nalog `N11` s preuzimanjem i isporukom na istoj lokaciji. Pri unosu novog naloga ili izmjeni postojećeg lokacije preuzimanja i isporuke moraju se razlikovati.

U novoj bazi s početnim podacima odabir svih naloga i kamiona uz zadane postavke pretrage daje djelomičan plan. Sva tri kamiona zajedno izvršavaju **11 od 13 naloga** na ukupno **218,1 km**, a `N15` i `N16` ostaju nedodijeljeni.

Ponovno učitavanje vraća početne zapise prema njihovim oznakama, uključujući oznaku baze. PostgreSQL dodjeljuje nove oznake naloga nakon postojećih. Dodatni zapisi u katalogu, korisnički računi i spremljeni planovi ostaju sačuvani. Nova baza kreće s praznom poviješću optimizacija, a lokalni demo račun dodaje se zasebnom naredbom.

## Struktura projekta

Ovo je **monorepo** s npm radnim prostorima (`workspaces`). Sučelje i API imaju zasebne pakete pod `apps/`, a zajednički tipovi, optimizator i pristup bazi nalaze se pod `packages/`. Zajednički repozitorij i lockfile omogućuju instalaciju iz korijena i usklađene izmjene, primjerice kad isti tip naloga koriste i sučelje i API.

| Mapa                 | Namjena                                                                                  |
| -------------------- | ---------------------------------------------------------------------------------------- |
| `apps/web`           | React, TypeScript, Vite, Ant Design, Tailwind CSS, TanStack Query, i18next i izvoz u PDF |
| `apps/api`           | Node.js i Express REST API, provjera podataka pomoću Zoda, autentikacija i planiranje    |
| `packages/shared`    | Zajednički tipovi i sheme, zadana pravila i izvorni probni podaci s dva kamiona          |
| `packages/optimizer` | Pretraga u TypeScriptu, simulacija ruta i neovisna provjera rješenja                     |
| `packages/database`  | Pristup PostgreSQL-u putem Prisme, verzionirane migracije i svi demo podaci              |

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

`GET /api/health` je javno dostupan. Rute za autentikaciju i planiranje zahtijevaju HTTPS. Za zahtjeve koji mijenjaju podatke zaglavlje `Origin` mora odgovarati dopuštenom ishodištu, a za planiranje je potrebna prijava.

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
- Pri upisu lokacije šalju se `code`, `name`, `xKm`, `yKm` i `isBase`.
- Pri upisu vozila šalju se `code`, `name`, `maxPayloadKg` i `maxMachineCount`.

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

Naredbe pokreni iz korijena projekta nakon instalacije paketa. Za testove PostgreSQL može biti ugašen. Na macOS-u i Linuxu koristi `npm` umjesto `npm.cmd`.

```powershell
# Svi testovi
npm.cmd test

# Naziv, rezultat i trajanje svakog testa
npm.cmd test -- --reporter=verbose

# Samo testovi poslovnih ograničenja ruta
npm.cmd test -- --reporter=verbose -t "route constraints"
```

### Ostale provjere

```bash
npm run format:check
npm run lint
npm run typecheck
npm run build
```

Naredba `npm run format` oblikuje kod pomoću Prettiera. Vitest pokreće testove izračuna ruta i neovisne provjere plana te testove API-ja koji koriste Supertest i probni repozitorij. Testovi provjeravaju ograničenja mase i broja strojeva, preuzimanje prije isporuke, prijevoz istim kamionom, prazne rute, povratak u bazu, ograničenje vožnje, zaokruživanje po dionici, više radnji na stajanju, dodjelu teških strojeva, obuhvat naloga, ponovljivost pretrage, lokalno poboljšanje plana, nevažeće reference i rad sa spremljenim planovima.

Za demonstraciju otvori katalog na stranici **Pregled**, a zatim odaberi naloge i kamione na stranici **Planer ruta**. Postavi datum i vrijeme početka te pokreni optimizaciju. Odaberi lokaciju na karti za prikaz očekivanog završetka radnji i provjeri razloge za nedodijeljene naloge. Spremi plan s nazivom, otvori ga iz **Povijesti** i preuzmi PDF.

Izgrađenu verziju API-ja pokreni naredbom `npm run start -w @up-rent/api`. Dok API radi, naredba `npm run preview -w @up-rent/web` lokalno poslužuje izgrađenu verziju sučelja.

## Ograničenja i upotreba umjetne inteligencije

Aplikacija modelira vožnju kartezijskim koordinatama i zadanom prosječnom brzinom. Koristi sinkronu heurističku pretragu s ograničenim brojem provjera. Prijavljeni korisnici dijele katalog i spremljene planove. Planer izračunava jedan raspored od odabranog početka, uz prijelaz vremena stajanja na sljedeći datum prema potrebi.

OpenAI Codex pomogao je pri izradi aplikacije, testova i dokumentacije. Provjera je uključila automatizirane testove poslovnih pravila i API-ja, statičke provjere, izgradnju produkcijske verzije i prolazak kroz aplikaciju u pregledniku. Migracije i ponovljeni unos početnih podataka provjereni su na lokalnom PostgreSQL-u 18. Zahtjevi prema pokrenutom API-ju potvrdili su spremanje potpunih i djelomičnih planova te dohvat snimki povijesnih podataka. Konfiguracija Docker Composea provjerena je naredbom `docker compose config --quiet`.

Za buduće izmjene evidentiraj korišteni AI alat, u čemu je pomogao i tko je rad neovisno provjerio.

Tehničke upute korištene pri izradi. [Postavljanje Prisme 7 s PostgreSQL-om](https://www.prisma.io/docs/v7/prisma-orm/quickstart/postgresql) · [Prilagodba teme u Ant Designu](https://ant.design/docs/react/customize-theme/)
