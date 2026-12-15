# Znaménka · PWA 0.22.0

## Společné ovládání 0.22.0

- Dole najdete Domů, Přehled těla, Znaménka a Nastavení. Přehled těla nabízí 11 oblastí a celou postavu. Bod v oblasti a bod na postavě se ukládají samostatně.
- Nad snímkem se přepíná Přehled, Historie a Analýza. Pro porovnání dvou snímků zvolte Vedle sebe, Překrytí nebo Rozdíl. Úpravy provedete tužkou.
- PWA podporuje přehledové fotografie, příznaky a záznamy vyšetření. V náhledu zprávy použijte tisk a možnost uložení PDF podle zařízení.
- Šifrovaný soubor `.znam` obsahuje i citlivé údaje vyšetření a přehledové fotografie. Pro přenos těchto údajů použijte na obou stranách alespoň 0.22.0. Sloučení přidává nové položky. U již uložených vyšetření a přehledových fotek ponechá místní záznam včetně poznámky.
- Webová záloha zachová uložená webová porovnání. Výsledky analýz mezi platformami nepřecházejí. Algoritmy se liší. Web používá pro připomínky kalendář a nemá vlastní biometrický zámek. Rozhraní webu je české.

## Kalibrace a zarovnání v PWA

1. V Nastavení stáhněte [arch kartiček](assets/card.pdf). Tiskněte v měřítku 100 % a ověřte rozměry pravítkem. Do snímku umístěte právě jednu celou kartičku ve stejné rovině jako sledované místo. Foťte kolmo, bez odlesků.
2. Po vyfocení nebo výběru z galerie zkontrolujte všechny čtyři vyznačené rohy plného černého rámečku 30 × 20 mm. Přerušovaný okraj slouží k vystřižení. Pokud rámeček sedí, potvrďte **Rohy sedí, použít měřítko**. U starší fotografie bez měřítka ji otevřete a potvrďte uložení změn. Při neúspěchu použijte ruční měření nebo vyfoťte znovu.
3. Pro průměr stačí při známém měřítku označit dva protilehlé okraje. Odebrání kartičky v detailu fotografie odstraní i její odvozené měření. Původní JPEG se nezmění.
4. V detailu vyberte **Porovnat fotografie → Zarovnat**. Zvolte starší snímek. Výpočet hledá posun a otočení do přibližně 30° ve společném výřezu. Rozpoznanou kartičku při hledání shody vynechá. Měřítko z obou snímků určuje společnou velikost výřezu. Bez něj je překrytí pouze orientační.
5. Ověřte překrytí okolních detailů posuvníkem krytí. Při nejisté shodě použijte **Upřesnit střed znaménka**, označte odpovídající body a spusťte přepočet. Posun a natočení můžete doladit ručně. Náhled neupravuje snímky ani hodnoty grafu. Nevyrovnává perspektivu a deformace kůže.
6. Z detailu s budoucím termínem lze stáhnout jednorázovou událost .ics na 18.00 s upozorněním 15 minut předem. V kalendáři ji potvrďte. Obsahuje obecný text bez fotky a jména. Změny plánu se nepropíší automaticky. PWA sama na pozadí oznámení neposílá.

Kontrolní výpočty probíhají místně. Samotná detekce kartičky nezaručuje přesné fyzické měření. Výsledky nejsou klinicky ověřené.

## Přenos dat v 0.22.0

V Nastavení vyberte export všech profilů nebo jednoho profilu. Před sloučením zkontrolujte počty nových položek, datum souboru a cílový profil. U starších souborů nemusí být datum dostupné. Varování o stáří porovnává datum archivu s posledním známým archivem v tomto zařízení. Neurčuje, která jednotlivá úprava je novější.

Rozbalte rozdílné záznamy. Nové položky se přidají vždy. U shodných ID se ve výchozím stavu zachovají místní hodnoty. Zaškrtnutím přebíráte společné údaje vybraného záznamu jako celek, například poznámku, datum a měření jedné fotografie. Neshoda obsahu JPEG u stejného ID sloučení zastaví. Při sloučení se nic nemaže. Pro export jednoho profilu vyberte na webu sloučení, úplná obnova takového souboru je v PWA 0.22.0 blokovaná. Ve starších verzích tato ochrana chybí.

Formát zůstává šifrovaný a čte soubory 0.20.0. Plány ani stav rozpracované kontroly se nepřenášejí. Před aktualizací proveďte samostatnou zálohu a ponechte původní adresu PWA včetně cesty.

## Co je nového ve verzi 0.20.0

- **Plán profilu** nastaví období od poslední fotografie pro všechny záznamy dané osoby. V detailu použijte **Přehled → Další focení** pro výjimku. Volba **Podle profilu** znovu převezme společné nastavení. **Bez plánu** ruší opakování. Vlastní datum je jednorázové a splní ho fotografie z daného nebo pozdějšího dne.
- **Začít kontrolu** otevře znaménka bez fotky a ta, u kterých nastal termín. Když není žádný termín k vyřízení, lze projít všechna. Filtr **Ke kontrole** zahrne i snímky bez měřítka. Položky se mohou započítat do více počtů, v seznamu jsou jednou.
- Kontrolu můžete přerušit a později pokračovat u stejného profilu. Přeskočená znaménka zůstávají v deníku a jejich termín se nemění. Na konci potvrďte souhrn. Pořízení staršího snímku z galerie může stále ponechat termín nesplněný.
- **Přehled** ukazuje poslední snímek a měření. **Historie** řadí snímky podle data a umožňuje porovnání. **Analýza** nabízí vývoj průměru a podrobnější výsledky. U grafu každému dni odpovídá poslední dostupné měření. Změna rozměru je popis měření a může záviset na způsobu focení.
- **Plány, rozpracované kontroly a časy přenosů se ukládají jen na tomto zařízení.** Nejsou obsahem souboru `.znam`. Přesun mezi aplikacemi zůstává ruční. Při přerušení kontroly se uchová postup po jednotlivých položkách. Rozpracovanou fotku před zavřením aplikace uložte.

Na webu se termíny zobrazují v deníku bez systémových oznámení. Po uložení fotografie můžete rovnou změřit průměr. Označte čtyři body, pak tažením upravte kterýkoli bod. Při přidržení se ukáže lupa. Odhad osvětlení a ostrosti je orientační. Při úpravě fotky se rozepsaná poznámka přenese do měření. Uložení měření uloží i poznámku a upravené datum.

Nastavení ukazuje poslední žádost o stažení zálohy. Prohlížeč nemůže potvrdit, že jste soubor skutečně uložili. Zkontrolujte soubor v místě stažení.

Samostatný český fotografický deník pro mobilní prohlížeč. Všechny soubory potřebné pro běh aplikace jsou ve složce. Není potřeba kompilace, účet uživatele ani vlastní serverová databáze.

## Spuštění na GitHub Pages

1. Na GitHubu vytvořte samostatný repozitář, například `znamenka`. Do kořene větve `main` vložte **obsah této složky**. Soubor `index.html` musí ležet přímo v kořeni, vedle `sw.js`, `app.js`, `store.js`, `analysis.js`, `vision.js`, `style.css`, `manifest.webmanifest` a adresáře `assets`. Zachovejte i `.nojekyll` a `.gitignore`.
2. V repozitáři otevřete **Settings → Pages → Build and deployment**. Jako zdroj zvolte **Deploy from a branch**, vyberte **main** a **/(root)** a uložte výběr. Použijte HTTPS. Dostupnost Pages pro soukromé repozitáře závisí na tarifu. [Postup na GitHubu](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
3. Otevřete URL zobrazenou v Pages, obvykle `https://UZIVATEL.github.io/znamenka/`. První načtení vyžaduje internet. Smyslem hostingu je zpřístupnit program. Do repozitáře nikdy nevkládejte osobní fotky, zálohy ani testovací zdravotní záznamy.
4. Na iPhonu otevřete web v Safari. Z nabídky **Sdílet** zvolte **Přidat na plochu** a případně zapněte **Otevřít jako webovou aplikaci**. [Návod Apple](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/27/ios/27)
5. Nejdřív spusťte ikonu z plochy online. V Nastavení deníku počkejte na zprávu „Aplikace je připravena offline“. Zkuste aplikaci zavřít a znovu otevřít v letovém režimu. Před zadáváním skutečných údajů vyzkoušejte obnovu zkušební zálohy.

## Soukromí a uchování dat

- **Pro osobní fotografie používejte vlastní vyhrazenou HTTPS doménu nebo subdoménu** bez jiných aplikací a s důvěryhodnými správci. Projekty pod stejným `uzivatel.github.io` mají společný původ. Skripty jiného projektu na témže hostiteli mohou přistupovat k IndexedDB i při odlišné cestě. Oddělené názvy databází tento přístup nezablokují. [Pravidla stejného původu](https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy)
- Aplikace načítá své soubory ze serveru, všechny fotky a poznámky ukládá do místní IndexedDB. Nemá externí analytické služby, synchronizaci ani síťový přenos obsahu deníku. Profil slouží k třídění a nevyžaduje přihlášení. **Místní databáze není aplikací šifrována.** Zamkněte zařízení a nepoužívejte sdílený profil prohlížeče.
- Smazání dat webu, omezení úložiště nebo odstranění aplikace může znamenat ztrátu dat. Při změně zařízení, prohlížeče, URL, domény či přechodu ze Safari na ikonu na ploše může být úložiště oddělené. Předem stáhněte zálohu.
- **Nastavení → Vytvořit zálohu** umožňuje vybrat všechny profily nebo jeden profil. Zvolte heslo s alespoň 12 znaky a stáhněte soubor `.znam`. Uložte heslo odděleně. Export používá AES-GCM 256, PBKDF2-SHA-256 s 600 000 iteracemi, náhodnou solí a IV. Zapomenuté heslo nelze obnovit.
- **Obnovit ze souboru** vyžaduje heslo. Po kontrole a potvrzení se celý deník nahradí obsahem zálohy. Zálohujte předem také cílový deník. Export i obnova pracují v paměti, velké archivy mohou přesáhnout kapacitu telefonu.

## Použití a omezení

- Přes jméno nahoře přidáte a přepnete profily. Znaménko lze uložit i bez snímku. V úpravách lze doplnit bod na mapě těla a poznámku.
- Při importu z galerie vyberte a potvrďte skutečné datum. Aplikace nabízí dnešní datum a nečte EXIF. Snímky převádí na JPEG s delší stranou nejvýše 2400 px. Pro archiv originálů používejte zvláštní úložiště.
- **Vyfotit znovu** nabídne živý náhled s posledním snímkem. Posuvník mění jeho krytí. Do uložené fotky se předloha ani vodítko nekreslí. Pokud kamera není dostupná, použijte galerii.
- **Porovnat fotografie** umožní srovnat starší fotku s nejnovější vedle sebe nebo překrytím. Třetí režim nabízí automatické zarovnání.
- **Změřit průměr** bez uloženého měřítka vyžaduje viditelné pravítko ve stejné rovině. Zadejte délku úseku v mm, označte oba konce tohoto úseku a potom dva okraje znaménka. Měření je orientační.

## Přenos mezi iOS a PWA

1. Před přenosem si zazálohujte cílový deník. V iOS otevřete **Nastavení → Přenos mezi iOS a PWA → Export**. Na webu použijte **Nastavení → Vytvořit zálohu**. Zadejte heslo alespoň o 12 znacích a uložte soubor `.znam` do Souborů. Heslo si uschovejte odděleně. Limit archivu je 100 MB.
2. V cílové aplikaci vyberte **Import** na téže obrazovce iOS nebo **Sloučit se souborem .znam** v Nastavení webu. Zadejte heslo, vyberte soubor a zkontrolujte profily a počty. Potvrďte **Sloučit deníky**. Na webu je úplná obnova samostatná a přepíše celý deník.
3. Zkontrolujte aktivní profil. Stejnojmenné profily s odlišným ID zůstanou oddělené. Rozdíly řešte podle pokynů výše.

Soubor zahrnuje vybrané profily podle jména a ID, znaménka, poznámky, příznaky, detailní fotografie s datem, měřítkem a měřením. Souřadnice na celé postavě a na detailu části těla jsou oddělené. Formát čte i zálohy PWA 0.18.0. Přenášejí se také přehledové fotografie těla a záznamy vyšetření. Datum narození, nastavení a výsledky analýz se mezi platformami nepřenášejí. Pro úplnou zálohu iOS tento export nestačí.

## Analýza v detailu znaménka

- Graf používá poslední dostupné měření průměru z každého dne. Od dvou dnů ukazuje změnu vůči prvnímu i předchozímu měření.
- Klepněte na střed tmavší oblasti a ověřte žlutý obrys. Web počítá neshodu po otočení, proměnlivost jasu, kontrast a při známém měřítku i plochu. Úprava středu platí pro náhled.
- Ze tří a více dnů s měřítkem porovná první, předchozí a poslední den po potvrzení obrysů. Poslední fotka musí mít měřítko. Pokud se obrys nepodaří určit, rozdíl se nezobrazí.
- Experimentální výpočty probíhají místně i offline. Přesnost na skutečných fotografiích není klinicky ověřena. Stíny, úhel, odlesky a chloupky mohou výsledky zkreslit. Výstup neurčuje diagnózu ani zdravotní riziko. Web nepřebírá kompletní výpočty iOS, PDF reporty, biometrický zámek ani systémové připomínky.

Před aktualizací stáhněte zálohu. Pro zachování místního úložiště použijte stejnou adresu včetně cesty a stejný profil prohlížeče.

## Vývoj

Pro lokální kontrolu v této složce spusťte `python3 -m http.server 8754 --bind 127.0.0.1` a otevřete `http://127.0.0.1:8754/`. Přímé otevření HTML ze souboru neaktivuje PWA. Pro telefon používejte HTTPS.

Při každé aktualizaci změňte identifikátor cache v `sw.js` a doplňte případné nové statické soubory do pole `files`. Po nasazení zavřete všechna otevřená okna deníku a znovu jej otevřete online na původní adrese. Aplikační cache a osobní IndexedDB jsou oddělené.

