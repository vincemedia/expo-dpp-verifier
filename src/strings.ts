export const languages = ['en', 'nl', 'de', 'fr', 'es'] as const
export type Language = (typeof languages)[number]
export const languageFor = (code: string | null | undefined): Language =>
  languages.find(l => l === code?.toLowerCase().split(/[-_]/)[0]) ?? 'en'
// App copy only. Never pass identifiers, signed records or supplied names through this catalogue.
const rows = `
We can’t confirm who issued this|We weten niet wie dit paspoort heeft uitgegeven|Wir können den Aussteller nicht bestätigen|Nous ne pouvons pas confirmer qui a créé ce passeport|No podemos confirmar quién emitió este pasaporte
Ask the seller for the maker’s name and compare the label.|Vraag de verkoper wie het heeft gemaakt en vergelijk het etiket.|Frag den Verkäufer nach dem Hersteller und vergleiche das Etikett.|Demandez au vendeur le nom du fabricant et comparez l’étiquette.|Pregunta al vendedor quién lo fabricó y compara la etiqueta.
An update is on the way|Er komt een update aan|Eine Aktualisierung steht an|Une mise à jour est en cours|Hay una actualización en curso
The new record isn’t ready yet. Check again before you use this passport.|De nieuwe gegevens zijn nog niet klaar. Controleer het paspoort opnieuw voor gebruik.|Der neue Eintrag ist noch nicht fertig. Prüfe den Pass vor der Nutzung erneut.|La nouvelle entrée n’est pas encore prête. Vérifiez à nouveau le passeport avant de l’utiliser.|La nueva entrada aún no está lista. Vuelve a comprobar el pasaporte antes de usarlo.
Explain this result|Leg dit resultaat uit|Ergebnis erklären|Expliquer ce résultat|Explicar este resultado
Check for updates|Zoek naar updates|Nach Updates suchen|Chercher des mises à jour|Buscar actualizaciones
Inside the file|In dit bestand|Dateiinhalt|Dans le fichier|Contenido del archivo
Compare codes|Codes vergelijken|Codes vergleichen|Comparer les codes|Comparar códigos
The codes match|De codes komen overeen|Die Codes stimmen überein|Les codes correspondent|Los códigos coinciden
The codes don’t match|De codes verschillen|Die Codes stimmen nicht überein|Les codes sont différents|Los códigos no coinciden
Back to file|Terug naar bestand|Zurück zur Datei|Retour au fichier|Volver al archivo
Done|Klaar|Fertig|Terminé|Listo
Report options|Rapportopties|Berichtsoptionen|Options du rapport|Opciones del informe
Repair & resale|Reparatie en doorverkoop|Reparatur und Weiterverkauf|Réparation et revente|Reparación y reventa
New updates may be missing.|Nieuwe updates kunnen ontbreken.|Neuere Einträge können fehlen.|Des mises à jour peuvent manquer.|Pueden faltar actualizaciones.
Over a day old · Updates may be missing|Ouder dan een dag · Updates kunnen ontbreken|Älter als ein Tag · Updates können fehlen|Plus d’un jour · Mises à jour potentiellement manquantes|Más de un día · Pueden faltar actualizaciones
A draft can’t confirm who made the item.|Een concept bevestigt niet wie het product heeft gemaakt.|Ein Entwurf bestätigt nicht, wer den Artikel hergestellt hat.|Un brouillon ne confirme pas qui a fabriqué le produit.|Un borrador no confirma quién fabricó el artículo.
“Not checked” means there wasn’t enough information for a result.|‘Niet gecontroleerd’ betekent dat er te weinig informatie was.|„Nicht geprüft“ bedeutet, dass Informationen fehlten.|« Non vérifié » signifie que les informations étaient insuffisantes.|«Sin verificar» indica que faltaba información.
Enter this code in Studio|Voer deze code in Studio in|Diesen Code in Studio eingeben|Saisissez ce code dans Studio|Introduce este código en Studio
This matches the draft version only.|Dit bevestigt alleen de conceptversie.|Dies vergleicht nur die Entwurfsversion.|Ce code compare uniquement la version du brouillon.|Solo comprueba la versión del borrador.
Ask about a repair|Vraag naar reparatie|Reparatur anfragen|Demander une réparation|Consultar reparación
Buying or selling used|Tweedehands kopen of verkopen|Gebraucht kaufen oder verkaufen|Acheter ou vendre d’occasion|Comprar o vender de segunda mano
Share message|Bericht delen|Nachricht teilen|Partager le message|Compartir mensaje
Can you confirm repair options, cost and warranty coverage?|Welke reparaties zijn mogelijk, wat kosten ze en vallen ze onder de garantie?|Welche Reparaturen sind möglich, was kosten sie und gilt die Garantie?|Quelles sont les réparations possibles, leur coût et la garantie applicable ?|¿Qué reparaciones hay, cuánto cuestan y las cubre la garantía?
Please scan the passport yourself and compare the label. Ask for proof of purchase and repair receipts.|Scan zelf het paspoort en vergelijk het etiket. Vraag om aankoop- en reparatiebonnen.|Scanne den Pass selbst und vergleiche das Etikett. Frage nach Kauf- und Reparaturbelegen.|Scannez vous-même le passeport et comparez l’étiquette. Demandez les justificatifs d’achat et de réparation.|Escanea el pasaporte y compara la etiqueta. Pide comprobantes de compra y reparación.
Check the details before sharing them with a repair shop. Add a description of the problem.|Controleer de gegevens voordat je ze deelt met een reparateur. Beschrijf het probleem.|Prüfe die Angaben vor der Weitergabe an die Werkstatt. Beschreibe das Problem.|Vérifiez les détails avant de les partager avec un réparateur. Décrivez le problème.|Revisa los datos antes de enviarlos al taller. Describe el problema.
Compare the label in person and check the product journey for repairs. The passport can’t prove ownership.|Vergelijk het etiket ter plekke en kijk in de geschiedenis naar reparaties. Het paspoort bewijst geen eigendom.|Vergleiche das Etikett vor Ort und suche im Verlauf nach Reparaturen. Der Pass beweist kein Eigentum.|Comparez l’étiquette sur place et recherchez les réparations dans l’historique. Le passeport ne prouve pas la propriété.|Compara la etiqueta en persona y busca reparaciones en el historial. El pasaporte no prueba la propiedad.
Scan serial|Serienummer scannen|Seriennummer scannen|Lire le numéro|Leer número
Check the text against the label before comparing.|Controleer de tekst op het etiket voor je vergelijkt.|Prüfe den Text vor dem Vergleich am Etikett.|Vérifiez le texte sur l’étiquette avant de comparer.|Comprueba el texto de la etiqueta antes de comparar.
Camera unavailable. Choose a photo or type the serial.|Camera niet beschikbaar. Kies een foto of typ het serienummer.|Kamera nicht verfügbar. Wähle ein Foto oder gib die Seriennummer ein.|Caméra indisponible. Choisissez une photo ou saisissez le numéro.|Cámara no disponible. Elige una foto o escribe el número.
Try a closer photo of the serial or type it below.|Maak een foto van dichterbij of typ het serienummer hieronder.|Fotografiere die Seriennummer näher oder gib sie unten ein.|Prenez une photo plus proche ou saisissez le numéro ci-dessous.|Haz una foto más de cerca o escribe el número abajo.
Which number is on the label?|Welk nummer staat op het etiket?|Welche Nummer steht auf dem Etikett?|Quel numéro figure sur l’étiquette ?|¿Qué número aparece en la etiqueta?
Ask the seller for a different passport.|Vraag de verkoper om een ander paspoort.|Bitte den Verkäufer um einen anderen Pass.|Demandez un autre passeport au vendeur.|Pide otro pasaporte al vendedor.
Check the label again|Controleer het etiket opnieuw|Etikett erneut prüfen|Revérifiez l’étiquette|Vuelve a revisar la etiqueta
This passport may belong to another item.|Dit paspoort hoort mogelijk bij een ander product.|Dieser Pass gehört vielleicht zu einem anderen Artikel.|Ce passeport correspond peut-être à un autre article.|Este pasaporte podría corresponder a otro artículo.
Ask the seller for a current passport.|Vraag de verkoper om een actueel paspoort.|Bitte den Verkäufer um einen aktuellen Pass.|Demandez un passeport à jour au vendeur.|Pide al vendedor un pasaporte actualizado.
Try again when you’re online.|Probeer het opnieuw zodra je online bent.|Versuche es erneut, wenn du online bist.|Réessayez une fois en ligne.|Inténtalo cuando tengas conexión.
Latest update unknown|Laatste update onbekend|Letzte Aktualisierung unbekannt|Dernière mise à jour inconnue|Última actualización desconocida
Check again before relying on this record.|Controleer dit opnieuw voordat je erop vertrouwt.|Prüfe erneut, bevor du dich darauf verlässt.|Vérifiez à nouveau avant de vous y fier.|Compruébalo otra vez antes de confiar en este registro.
Test passport|Testpaspoort|Testpass|Passeport de test|Pasaporte de prueba
For practice only.|Alleen om te oefenen.|Nur zum Üben.|Pour s’entraîner uniquement.|Solo para practicar.
Ask the seller who issued this passport.|Vraag de verkoper wie dit paspoort heeft uitgegeven.|Frag den Verkäufer, wer diesen Pass ausgestellt hat.|Demandez au vendeur qui a émis ce passeport.|Pregunta al vendedor quién emitió este pasaporte.
Product format unchecked|Productformaat niet gecontroleerd|Produktformat ungeprüft|Format du produit non vérifié|Formato del producto sin verificar
Confirm the details with the issuer.|Bevestig de gegevens bij de uitgever.|Bestätige die Angaben beim Aussteller.|Confirmez les informations auprès de l’émetteur.|Confirma los datos con el emisor.
No serial to compare|Geen serienummer om te vergelijken|Keine Seriennummer zum Vergleichen|Aucun numéro à comparer|Sin número de serie para comparar
Check the item|Controleer het product|Artikel prüfen|Vérifiez l’article|Comprueba el artículo
Compare the serial on the label.|Vergelijk het serienummer op het etiket.|Vergleiche die Seriennummer auf dem Etikett.|Comparez le numéro de série de l’étiquette.|Compara el número de serie de la etiqueta.
A copied label can also match.|Een gekopieerd etiket kan ook overeenkomen.|Ein kopiertes Etikett kann auch übereinstimmen.|Une étiquette copiée peut aussi correspondre.|Una etiqueta copiada también puede coincidir.
Scan a product label to check its history.|Scan het etiket om de productgeschiedenis te bekijken.|Scanne das Etikett, um die Produktgeschichte zu prüfen.|Scannez l’étiquette pour vérifier l’historique du produit.|Escanea la etiqueta para consultar el historial del producto.
months|maanden|Monate|mois|meses
month|maand|Monat|mois|mes
Try both outcomes or enter a serial below.|Probeer beide uitkomsten of voer een serienummer in.|Probiere beide Ergebnisse aus oder gib eine Seriennummer ein.|Testez les deux résultats ou saisissez un numéro de série.|Prueba los dos resultados o escribe un número de serie.
Try a match|Test gelijke nummers|Gleiche Nummern testen|Tester une correspondance|Probar coincidencia
Try a mismatch|Test andere nummers|Andere Nummer testen|Tester une différence|Probar discrepancia
Check for a match|Nummers controleren|Nummern prüfen|Vérifier la correspondance|Comprobar coincidencia
From the passport|Uit het paspoort|Aus dem Pass|Dans le passeport|En el pasaporte
Issuer unconfirmed|Uitgever onbevestigd|Aussteller unbestätigt|Émetteur non confirmé|Emisor sin confirmar
Issuer check failed|Controle uitgever mislukt|Ausstellerprüfung fehlgeschlagen|Échec du contrôle de l’émetteur|Error al verificar el emisor
Issuer key revoked|Sleutel uitgever ingetrokken|Ausstellerschlüssel widerrufen|Clé de l’émetteur révoquée|Clave del emisor revocada
Warranty until|Garantie tot|Garantie bis|Garantie jusqu’au|Garantía hasta
Ask the seller to confirm coverage before you buy or book a repair.|Vraag de verkoper de garantie te bevestigen voordat je koopt of een reparatie plant.|Lass dir vor dem Kauf oder einer Reparatur die Garantie vom Verkäufer bestätigen.|Demandez au vendeur de confirmer la garantie avant un achat ou une réparation.|Pide al vendedor que confirme la cobertura antes de comprar o solicitar una reparación.
Can you confirm the warranty for this item?|Kunt u de garantie voor dit product bevestigen?|Können Sie die Garantie für diesen Artikel bestätigen?|Pouvez-vous confirmer la garantie de cet article ?|¿Puede confirmar la garantía de este artículo?
Copy question for seller|Vraag voor verkoper kopiëren|Frage an Verkäufer kopieren|Copier la question au vendeur|Copiar pregunta al vendedor
Question copied|Vraag gekopieerd|Frage kopiert|Question copiée|Pregunta copiada
Latest|Laatste|Zuletzt|Dernier ajout|Último
Open saved report|Opgeslagen rapport openen|Gespeicherten Bericht öffnen|Ouvrir le rapport enregistré|Abrir informe guardado
The check is still running. These details come from the passport.|De controle loopt nog. Deze gegevens komen uit het paspoort.|Die Prüfung läuft noch. Diese Angaben stammen aus dem Pass.|Vérification en cours. Ces informations proviennent du passeport.|Verificación en curso. Estos datos proceden del pasaporte.
Checking the history|Geschiedenis controleren|Verlauf wird geprüft|Vérification de l’historique|Comprobando el historial
Comparing public records|Openbare gegevens vergelijken|Öffentliche Einträge werden verglichen|Comparaison des données publiques|Comparando registros públicos
Saved details|Opgeslagen gegevens|Gespeicherte Angaben|Détails enregistrés|Datos guardados
These details may have changed. We’re checking again.|Deze gegevens kunnen zijn gewijzigd. We controleren ze opnieuw.|Diese Angaben können sich geändert haben. Wir prüfen sie erneut.|Ces informations ont pu changer. Nous les vérifions à nouveau.|Estos datos pueden haber cambiado. Estamos comprobándolos de nuevo.
The check is still running. Compare the serial with the item.|De controle loopt nog. Vergelijk het serienummer met dat op het product.|Die Prüfung läuft noch. Vergleiche die Seriennummer mit der am Produkt.|Vérification en cours. Comparez le numéro de série avec celui du produit.|Verificación en curso. Compara el número de serie con el del producto.
TEST PASSPORT|TESTPASPOORT|TESTPASS|PASSEPORT TEST|PASAPORTE DE PRUEBA
Product passport|Productpaspoort|Produktpass|Passeport produit|Pasaporte de producto
Manufacturer|Fabrikant|Hersteller|Fabricant|Fabricante
Brand|Merk|Marke|Marque|Marca
Model|Model|Modell|Modèle|Modelo
Category|Categorie|Kategorie|Catégorie|Categoría
Materials|Materialen|Materialien|Matériaux|Materiales
Chemistry|Chemie|Chemie|Composition chimique|Composición química
Guarantee|Garantie|Garantie|Garantie|Garantía
Verified issuer|Geverifieerde uitgever|Verifizierter Aussteller|Émetteur vérifié|Emisor verificado
We couldn’t confirm who had the right to issue this passport.|We konden niet bevestigen wie dit paspoort mocht uitgeven.|Wir konnten nicht bestätigen, wer diesen Pass ausstellen durfte.|Nous n’avons pas pu confirmer qui avait le droit d’émettre ce passeport.|No hemos podido confirmar quién tenía derecho a emitir este pasaporte.
These checks cover the passport’s history. A QR code alone can’t prove the item is genuine.|Deze controle gaat over de geschiedenis. Een QR-code alleen bewijst niet dat het artikel echt is.|Wir prüfen den Verlauf. Ein QR-Code allein beweist keine Echtheit.|Le contrôle porte sur l’historique. Un code QR seul ne prouve pas l’authenticité.|Se verifica el historial. Un código QR por sí solo no demuestra la autenticidad.
No matching record turned up. Check the link or scan the label again. Some products don’t have a supported passport.|Geen gegevens gevonden. Controleer de link of scan opnieuw. Sommige producten hebben geen geschikt paspoort.|Kein Eintrag gefunden. Prüfe den Link oder scanne erneut. Nicht alle Produkte haben einen unterstützten Pass.|Aucun résultat. Vérifiez le lien ou scannez à nouveau. Certains produits n’ont pas de passeport compatible.|No hubo coincidencias. Comprueba el enlace o vuelve a escanear. Algunos productos no tienen un pasaporte compatible.
Still waiting for public records. You can cancel and try again later.|We wachten nog op openbare gegevens. Je kunt later opnieuw proberen.|Wir warten noch auf Daten. Du kannst abbrechen und es später erneut versuchen.|En attente des données publiques. Vous pouvez annuler et réessayer plus tard.|Esperando datos públicos. Puedes cancelar e intentarlo más tarde.
We found no sign of a later update. New records can take time to appear.|We vonden geen nieuwere gegevens. Updates zijn soms pas later zichtbaar.|Keine neueren Einträge gefunden. Aktualisierungen können sich verzögern.|Aucune mise à jour plus récente trouvée. De nouvelles entrées peuvent apparaître plus tard.|No encontramos actualizaciones posteriores. Las entradas nuevas pueden tardar en aparecer.
How it works|Zo werkt het|So geht’s|Fonctionnement|Cómo funciona
Scan again|Opnieuw scannen|Erneut scannen|Scanner à nouveau|Escanear de nuevo
Scan a product label|Scan een productetiket|Etikett scannen|Scanner une étiquette|Escanear una etiqueta
Photo not recognised|Foto niet herkend|Foto nicht erkannt|Photo non reconnue|Foto no reconocida
Camera unavailable|Camera niet beschikbaar|Kamera nicht verfügbar|Caméra indisponible|Cámara no disponible
No passport in this code|Geen paspoort in deze code|Kein Pass in diesem Code|Aucun passeport dans ce code|Este código no contiene un pasaporte
Allow camera access|Camera toestaan|Kamera erlauben|Autoriser la caméra|Permitir cámara
Open settings|Instellingen openen|Einstellungen öffnen|Ouvrir les réglages|Abrir ajustes
Allow camera access to read the QR code. Camera images stay on your phone.|Geef toegang tot de camera om de QR-code te lezen. Beelden blijven op je telefoon.|Erlaube den Kamerazugriff zum Scannen. Bilder bleiben auf dem Gerät.|Autorisez la caméra pour lire le code QR. Les images restent sur votre téléphone.|Permite usar la cámara para leer el código QR. Las imágenes se quedan en tu teléfono.
Turn on camera access for Passcheck in Settings, or choose a photo instead.|Geef Passcheck cameratoegang in Instellingen of kies een foto.|Erlaube die Kamera in den Einstellungen oder wähle ein Foto.|Autorisez la caméra dans les réglages ou choisissez une photo.|Activa la cámara en Ajustes o elige una foto.
Try a photo of the QR code or paste the passport link. You can check a product without a camera.|Kies een foto van de QR-code of plak de paspoortlink. Je hebt geen camera nodig.|Wähle ein Foto vom QR-Code oder füge den Link ein. Das geht auch ohne Kamera.|Choisissez une photo du code QR ou collez le lien. Pas besoin de caméra.|Elige una foto del código QR o pega el enlace del pasaporte. No necesitas cámara.
Look for a QR code marked “Product passport” or “DPP”. No data was sent.|Zoek een QR-code met “Productpaspoort” of “DPP”. Er is niets verstuurd.|Suche nach „Produktpass“ oder „DPP“. Es wurden keine Daten gesendet.|Cherchez un code QR « Passeport produit » ou « DPP ». Aucune donnée envoyée.|Busca un código QR con «Pasaporte de producto» o «DPP». No se enviaron datos.
Fit one QR code inside the frame.|Plaats één QR-code in het kader.|Halte einen QR-Code in den Rahmen.|Placez un seul code QR dans le cadre.|Coloca un solo código QR en el marco.
The check starts automatically.|De controle start vanzelf.|Die Prüfung startet automatisch.|Le contrôle démarre automatiquement.|La verificación comienza automáticamente.
Turn on flashlight|Zaklamp aan|Licht an|Allumer la lampe|Encender linterna
Turn off flashlight|Zaklamp uit|Licht aus|Éteindre la lampe|Apagar linterna
Serial numbers differ|Serienummers verschillen|Seriennummern weichen ab|Numéros différents|Los números no coinciden
Serial numbers match|Serienummers komen overeen|Seriennummern stimmen überein|Numéros identiques|Los números coinciden
The numbers match. A copied label could also match.|De nummers zijn gelijk. Dat kan ook bij een gekopieerd etiket.|Die Nummern stimmen überein. Das kann auch bei kopierten Etiketten passieren.|Les numéros correspondent. Une étiquette copiée pourrait aussi correspondre.|Los números coinciden. Una etiqueta copiada también podría coincidir.
Find “Serial” or “S/N” on the item. Type it exactly, including capital letters, spaces and any zeros at the start. It stays on this phone.|Zoek “Serial” of “S/N”. Typ ook de hoofdletters, spaties en nullen aan het begin. Het nummer blijft op je telefoon.|Suche nach „Serial“ oder „S/N“. Übernimm auch Großbuchstaben, Leerzeichen und führende Nullen. Die Nummer bleibt auf diesem Gerät.|Cherchez « Serial » ou « S/N ». Respectez les majuscules, espaces et zéros initiaux. Le numéro reste sur ce téléphone.|Busca «Serial» o «S/N». Respeta mayúsculas, espacios y ceros iniciales. El número se queda en el teléfono.
The last entry says this passport is no longer in use. Ask the seller for a current one.|Volgens de laatste vermelding is dit paspoort niet meer in gebruik. Vraag de verkoper om een geldig paspoort.|Laut letztem Eintrag wird dieser Pass nicht mehr verwendet. Bitte um einen aktuellen Pass.|Ce passeport est hors service selon la dernière entrée. Demandez un passeport à jour au vendeur.|La última entrada indica que este pasaporte ya no está en uso. Pide uno actualizado al vendedor.
A digital product passport is a record for a product. It can show when a company created the record and what changed later, like a repair.|Een digitaal productpaspoort laat zien wanneer een bedrijf het paspoort aanmaakte en wat er daarna veranderde, zoals een reparatie.|Ein digitaler Produktpass zeigt, wann ein Unternehmen den Eintrag angelegt hat und was später passiert ist, etwa eine Reparatur.|Le passeport numérique peut indiquer sa date de création et les événements suivants, comme une réparation.|El pasaporte digital puede mostrar cuándo se creó el registro y qué pasó después, por ejemplo una reparación.
Look for a QR code marked “Product passport” or “DPP” on the item or its packaging. Scan it, use a photo of the code or paste the link.|Zoek “Productpaspoort” of “DPP” op het artikel of de verpakking. Scan de code, kies een foto of plak de link.|Suche „Produktpass“ oder „DPP“ auf dem Produkt oder der Verpackung. Scanne den Code, wähle ein Foto oder füge den Link ein.|Cherchez « Passeport produit » ou « DPP » sur l’objet ou l’emballage. Scannez le code, utilisez une photo ou collez le lien.|Busca «Pasaporte de producto» o «DPP» en el artículo o el envase. Escanea el código, usa una foto o pega el enlace.
No. Passcheck checks the history against public records. Someone could still copy a real QR code onto a different item.|Nee. Passcheck vergelijkt de geschiedenis met openbare gegevens. Iemand kan een echte QR-code op een ander artikel plakken.|Nein. Passcheck vergleicht den Verlauf mit öffentlichen Daten. Echte QR-Codes lassen sich auf andere Artikel kopieren.|Non. Passcheck compare l’historique aux données publiques. Un vrai code QR peut être copié sur un autre objet.|No. Passcheck compara el historial con registros públicos. Un código auténtico puede copiarse en otro objeto.
Compare the serial number on the item with the one in the passport. If they differ, check for typos and ask the seller before you rely on the record.|Vergelijk beide serienummers. Controleer bij verschil op typefouten en vraag de verkoper om uitleg.|Vergleiche die Seriennummern. Prüfe bei Unterschieden die Eingabe und frage beim Verkäufer nach.|Comparez les numéros de série. En cas d’écart, vérifiez la saisie et consultez le vendeur.|Compara los números de serie. Si difieren, comprueba los datos y consulta al vendedor.
Passcheck sends the passport ID or product and serial numbers to the BSV Association’s passport service. It asks WhatsOnChain for public records and Chaintracks for block data by height. These services see your internet address. Scanning a code won’t open its website.|Passcheck stuurt het paspoort-ID of product- en serienummer naar de paspoortdienst van de BSV Association. WhatsOnChain levert openbare gegevens en Chaintracks ontvangt blokhoogtes. Deze diensten zien je IP-adres. Scannen opent geen website.|Die BSV Association erhält die Pass-ID oder Produkt- und Seriennummer. WhatsOnChain liefert öffentliche Daten, Chaintracks erhält Blockhöhen. Diese Dienste sehen die IP-Adresse. Ein Scan öffnet keine Website.|La BSV Association reçoit l’identifiant ou les numéros de produit et de série. WhatsOnChain fournit les données publiques et Chaintracks reçoit les hauteurs de bloc. Ces services voient votre adresse IP. Le scan n’ouvre aucun site.|La BSV Association recibe el ID o los números de producto y serie. WhatsOnChain aporta registros públicos y Chaintracks recibe alturas de bloque. Estos servicios ven tu dirección IP. El escaneo no abre ningún sitio.
Scan your first product label. Your last 20 reports stay on this phone so you can read them offline.|Scan je eerste etiket. De laatste 20 rapporten blijven op deze telefoon en zijn offline te lezen.|Scanne dein erstes Etikett. Bis zu 20 Berichte bleiben offline auf dem Gerät verfügbar.|Scannez une étiquette. Les 20 derniers rapports restent disponibles hors ligne sur ce téléphone.|Escanea una etiqueta. Los últimos 20 informes quedan disponibles sin conexión en tu teléfono.
Try part of the name or the last few digits of the serial number.|Probeer een deel van de naam of de laatste cijfers van het serienummer.|Gib einen Teil des Namens oder die letzten Ziffern der Seriennummer ein.|Essayez une partie du nom ou les derniers chiffres du numéro de série.|Prueba con parte del nombre o los últimos dígitos del número de serie.
entry|vermelding|Eintrag|entrée|entrada
entries|vermeldingen|Einträge|entrées|entradas
STEP|STAP|SCHRITT|ÉTAPE|PASO
OF|VAN|VON|SUR|DE
Check a product|Controleer een product|Produkt prüfen|Vérifier un produit|Verifica un producto
A product passport records an item’s history. Scan the QR code on its label to check that history.|Een productpaspoort beschrijft de geschiedenis van een product. Scan de QR-code op het etiket om die te controleren.|Ein Produktpass zeigt die Geschichte eines Produkts. Scanne den QR-Code auf dem Etikett, um sie zu prüfen.|Un passeport produit retrace l’histoire d’un objet. Scannez le code QR sur l’étiquette pour la vérifier.|Un pasaporte de producto recoge su historial. Escanea el código QR de la etiqueta para comprobarlo.
Scan QR code|QR-code scannen|QR-Code scannen|Scanner le code QR|Escanear código QR
Enter link|Link invoeren|Link eingeben|Saisir un lien|Introducir enlace
Paste or type a link|Plak of typ een link|Link einfügen oder eingeben|Coller ou saisir un lien|Pegar o escribir un enlace
Use photo|Foto gebruiken|Foto nutzen|Photo|Usar foto
Choose a photo or screenshot|Kies een foto of schermafbeelding|Foto oder Screenshot wählen|Choisir une photo ou une capture|Elegir foto o captura
Choose another photo|Andere foto kiezen|Anderes Foto wählen|Choisir une autre photo|Elegir otra foto
Try another photo|Andere foto|Anderes Foto|Autre photo|Otra foto
Reading…|Bezig met lezen…|Wird gelesen…|Lecture…|Leyendo…
Try a sample|Probeer een voorbeeld|Beispiel ausprobieren|Essayer un exemple|Probar un ejemplo
SAMPLE|VOORBEELD|BEISPIEL|EXEMPLE|EJEMPLO
Fictional home battery|Fictieve thuisbatterij|Fiktiver Heimspeicher|Batterie domestique fictive|Batería doméstica ficticia
Check Hearth 10 sample, fictional home battery|Controleer Hearth 10, een fictieve thuisbatterij|Hearth 10 prüfen, fiktiver Heimspeicher|Vérifier Hearth 10, batterie fictive|Verificar Hearth 10, batería ficticia
Guide me through the sample|Leg het voorbeeld uit|Beispiel Schritt für Schritt|Découvrir l’exemple|Guía del ejemplo
Try a fictional battery with a real history. No camera needed.|Probeer een fictieve batterij met een echte geschiedenis. Geen camera nodig.|Teste einen fiktiven Akku mit echten Einträgen. Ganz ohne Kamera.|Essayez une batterie fictive avec un historique réel, sans caméra.|Prueba una batería ficticia con historial real, sin cámara.
Look for five checks. They tell you if the history matches the public records.|Vijf controles laten zien of de geschiedenis klopt met de openbare gegevens.|Fünf Prüfungen zeigen, ob der Verlauf zu den öffentlichen Einträgen passt.|Cinq contrôles comparent l’historique aux données publiques.|Cinco controles comparan el historial con los registros públicos.
Compare the serial number on the result with the label. Even a real QR code can be copied.|Vergelijk het serienummer met het etiket. Ook een echte QR-code kan zijn gekopieerd.|Vergleiche die Seriennummer mit dem Etikett. Auch echte QR-Codes kann man kopieren.|Comparez le numéro de série à l’étiquette. Même un vrai code QR peut être copié.|Compara el número de serie con la etiqueta. Hasta un código QR real se puede copiar.
Next|Volgende|Weiter|Suivant|Siguiente
Previous step|Vorige stap|Zurück|Étape précédente|Paso anterior
Check Hearth 10|Controleer Hearth 10|Hearth 10 prüfen|Vérifier Hearth 10|Verificar Hearth 10
History|Geschiedenis|Verlauf|Historique|Historial
Recent checks|Recente controles|Letzte Prüfungen|Contrôles récents|Últimas verificaciones
Pinned and recent|Vastgezet en recent|Angeheftet und zuletzt geprüft|Épinglés et récents|Fijados y recientes
View history|Geschiedenis bekijken|Verlauf anzeigen|Voir l’historique|Ver historial
View all|Alles bekijken|Alle anzeigen|Tout voir|Ver todo
How Passcheck works|Hoe Passcheck werkt|So funktioniert Passcheck|Fonctionnement de Passcheck|Cómo funciona Passcheck
How it works and network|Uitleg en netwerk|Hilfe und Netzwerk|Aide et réseau|Ayuda y red
Back|Terug|Zurück|Retour|Volver
Enter a link|Voer een link in|Link eingeben|Saisir un lien|Introduce un enlace
Use the full passport link from the product label. A store page won’t work.|Gebruik de volledige paspoortlink van het etiket. Een winkelpagina werkt niet.|Gib den ganzen Passlink vom Etikett ein. Eine Shopseite reicht nicht.|Utilisez le lien complet du passeport sur l’étiquette. Le lien du magasin ne convient pas.|Usa el enlace completo del pasaporte de la etiqueta. Una página de tienda no sirve.
Passport link|Paspoortlink|Passlink|Lien du passeport|Enlace del pasaporte
Passport ID|Paspoort-ID|Pass-ID|Identifiant du passeport|ID del pasaporte
Paste from clipboard|Plakken van klembord|Aus Zwischenablage einfügen|Coller depuis le presse-papiers|Pegar del portapapeles
Paste|Plakken|Einfügen|Coller|Pegar
Clear input|Invoer wissen|Eingabe löschen|Effacer|Borrar
Check passport|Paspoort controleren|Pass prüfen|Vérifier le passeport|Verificar pasaporte
Advanced options|Geavanceerde opties|Erweiterte Optionen|Options avancées|Opciones avanzadas
Network and exact ID|Netwerk en exacte ID|Netzwerk und genaue ID|Réseau et identifiant exact|Red e ID exacto
Network|Netwerk|Netzwerk|Réseau|Red
Network settings|Netwerkinstellingen|Netzwerkeinstellungen|Réglages réseau|Ajustes de red
Try the Hearth 10 sample|Probeer Hearth 10|Hearth 10 ausprobieren|Essayer Hearth 10|Probar Hearth 10
Checking passport|Paspoort controleren|Pass wird geprüft|Vérification en cours|Verificando pasaporte
Checking on this device|Controle op dit apparaat|Prüfung auf diesem Gerät|Contrôle sur cet appareil|Verificación en este dispositivo
Cancel check|Controle annuleren|Prüfung abbrechen|Annuler le contrôle|Cancelar verificación
Find the passport|Paspoort zoeken|Pass suchen|Trouver le passeport|Buscar el pasaporte
Finding the passport|Paspoort zoeken|Pass wird gesucht|Recherche du passeport|Buscando el pasaporte
Looking up the product and serial numbers|Product- en serienummer opzoeken|Produkt- und Seriennummer suchen|Recherche des numéros de produit et de série|Buscando los números de producto y de serie
Read the rules for updates|Regels voor updates lezen|Regeln für Updates lesen|Lire les règles de mise à jour|Leer las reglas de actualización
Reading the rules for adding updates|Regels voor updates lezen|Regeln für Updates lesen|Lecture des règles de mise à jour|Leyendo las reglas de actualización
Check the history and its signatures|Geschiedenis en handtekeningen controleren|Verlauf und Signaturen prüfen|Vérifier l’historique et les signatures|Verificar historial y firmas
Looking for newer updates|Nieuwere updates zoeken|Neuere Einträge suchen|Recherche de mises à jour|Buscando novedades
Compare copies of the records|Kopieën vergelijken|Kopien vergleichen|Comparer les copies|Comparar copias
Check result|Resultaat|Ergebnis|Résultat|Resultado
History checks passed|Geschiedenis klopt met de gegevens|Verlauf erfolgreich geprüft|Historique vérifié|Historial verificado
Checks incomplete|Controle onvolledig|Prüfung unvollständig|Contrôle incomplet|Verificación incompleta
Checks failed|Controle mislukt|Prüfung fehlgeschlagen|Échec des contrôles|Falló la verificación
Review needed|Extra controle nodig|Weitere Prüfung nötig|À examiner|Revisión necesaria
The history matches the public records we found. Now compare the serial number with the label.|De geschiedenis komt overeen met de openbare gegevens die we vonden. Vergelijk nu het serienummer met het etiket.|Der Verlauf stimmt mit den gefundenen öffentlichen Einträgen überein. Vergleiche die Seriennummer mit dem Etikett.|L’historique correspond aux données publiques trouvées. Comparez le numéro de série à l’étiquette.|El historial coincide con los registros públicos encontrados. Compara el número de serie con la etiqueta.
We couldn’t check everything. Try again later. An incomplete check doesn’t mean the item is fake.|Niet alles kon worden gecontroleerd. Probeer het later opnieuw. Het product hoeft niet nep te zijn.|Wir konnten nicht alles prüfen. Versuche es später erneut. Das Produkt muss deshalb keine Fälschung sein.|Contrôle incomplet. Réessayez plus tard. Cela ne signifie pas que l’objet est faux.|No se pudo verificar todo. Vuelve a intentarlo más tarde. Esto no significa que el producto sea falso.
Something in the record didn’t match. Don’t rely on this passport. Ask the seller to explain the failed check.|Er klopt iets niet. Vertrouw dit paspoort niet. Vraag de verkoper om uitleg.|Etwas stimmt nicht. Verlasse dich nicht auf diesen Pass. Bitte den Verkäufer um eine Erklärung.|Une donnée ne correspond pas. Ne vous fiez pas à ce passeport. Demandez une explication au vendeur.|Hay datos que no coinciden. No confíes en este pasaporte. Pide una explicación al vendedor.
This history may be out of date or public records disagree. Ask the seller for the latest passport.|De geschiedenis kan verouderd zijn of de gegevens spreken elkaar tegen. Vraag de verkoper om het nieuwste paspoort.|Der Verlauf ist möglicherweise veraltet oder die Daten widersprechen sich. Bitte um den neuesten Pass.|L’historique est peut-être ancien ou les données divergent. Demandez le dernier passeport au vendeur.|El historial puede estar desactualizado o los registros discrepan. Pide el último pasaporte al vendedor.
A QR code can be copied. This check can’t prove the item is genuine.|Een QR-code kan worden gekopieerd. Deze controle bewijst niet dat het product echt is.|QR-Codes lassen sich kopieren. Die Prüfung beweist nicht, dass der Artikel echt ist.|Un code QR peut être copié. Ce contrôle ne prouve pas l’authenticité de l’objet.|Un código QR se puede copiar. Esta verificación no demuestra que el producto sea auténtico.
No newer entry found|Geen nieuwere gegevens gevonden|Kein neuerer Eintrag gefunden|Aucune entrée plus récente|No se encontró una entrada más reciente
Latest update unknown|Laatste update onbekend|Letzter Stand unbekannt|Dernière mise à jour inconnue|Última actualización desconocida
Newer activity found|Nieuwere activiteit gevonden|Neuere Aktivität gefunden|Activité plus récente détectée|Actividad posterior detectada
Records disagree|Gegevens spreken elkaar tegen|Widersprüchliche Einträge|Données contradictoires|Registros contradictorios
Checked on this device|Gecontroleerd op dit apparaat|Auf diesem Gerät geprüft|Vérifié sur cet appareil|Verificado en este dispositivo
FICTIONAL SAMPLE|FICTIEF VOORBEELD|FIKTIVES BEISPIEL|EXEMPLE FICTIF|EJEMPLO FICTICIO
PRODUCT|PRODUCT|PRODUKT|PRODUIT|PRODUCTO
Compare with the label|Vergelijk met het etiket|Mit dem Etikett vergleichen|Comparer avec l’étiquette|Comparar con la etiqueta
Practice with this sample|Oefen met dit voorbeeld|Mit dem Beispiel üben|Essayer avec cet exemple|Practicar con este ejemplo
Check the number on your item|Controleer het nummer op je product|Nummer am Produkt prüfen|Vérifier le numéro sur l’objet|Comprueba el número del producto
Product details|Productgegevens|Produktdetails|Détails du produit|Datos del producto
Serial number|Serienummer|Seriennummer|Numéro de série|Número de serie
Serial|Serienummer|Seriennummer|Nº de série|N.º de serie
Serial on the product|Serienummer op het product|Seriennummer am Produkt|Numéro de série sur l’objet|Número de serie del producto
Compare serial numbers|Serienummers vergelijken|Seriennummern vergleichen|Comparer les numéros|Comparar números de serie
Serial number in this link|Serienummer in deze link|Seriennummer im Link|Numéro de série dans ce lien|Número de serie de este enlace
Product code (GTIN)|Productcode (GTIN)|Produktcode (GTIN)|Code produit (GTIN)|Código de producto (GTIN)
AS REPORTED|VOLGENS HET PASPOORT|LAUT PASS|SELON LE PASSEPORT|SEGÚN EL PASAPORTE
Pin to history|Vastzetten|Im Verlauf anheften|Épingler|Fijar en el historial
Unpin from history|Losmaken|Lösen|Détacher|Desfijar
What did we check?|Wat hebben we gecontroleerd?|Was wurde geprüft?|Qu’avons-nous vérifié ?|¿Qué verificamos?
What can’t this prove?|Wat bewijst dit niet?|Was beweist das nicht?|Quelles sont les limites ?|¿Qué no demuestra?
What changed?|Wat is er veranderd?|Was hat sich geändert?|Qu’est-ce qui a changé ?|¿Qué ha cambiado?
Digital signatures|Digitale handtekeningen|Digitale Signaturen|Signatures numériques|Firmas digitales
Permission to publish|Publicatierecht|Veröffentlichungsrecht|Droit de publication|Permiso de publicación
Order of updates|Volgorde van updates|Reihenfolge der Einträge|Ordre des mises à jour|Orden de las actualizaciones
Public record|Openbaar register|Öffentlicher Eintrag|Registre public|Registro público
Matching copies|Overeenkomende kopieën|Gleiche Kopien|Copies identiques|Copias coincidentes
Issuer authority|Bevoegdheid uitgever|Berechtigung des Ausstellers|Autorisation de l’émetteur|Autorización del emisor
Product data|Productgegevens|Produktdaten|Données du produit|Datos del producto
Product journey|Productgeschiedenis|Produktverlauf|Parcours du produit|Recorrido del producto
Passport issued|Paspoort uitgegeven|Pass ausgestellt|Passeport émis|Pasaporte emitido
Passport retired|Paspoort ingetrokken|Pass stillgelegt|Passeport retiré|Pasaporte retirado
Passport transferred|Paspoort overgedragen|Pass übertragen|Passeport transféré|Pasaporte transferido
Record updated|Gegevens bijgewerkt|Eintrag aktualisiert|Données mises à jour|Registro actualizado
Show more entries|Meer tonen|Weitere Einträge|Afficher la suite|Mostrar más
Full evidence report|Volledig bewijsrapport|Vollständiger Prüfbericht|Rapport détaillé|Informe completo
Evidence report|Bewijsrapport|Prüfbericht|Rapport détaillé|Informe de pruebas
Check another passport|Ander paspoort controleren|Weiteren Pass prüfen|Vérifier un autre passeport|Verificar otro pasaporte
Check again|Opnieuw controleren|Erneut prüfen|Vérifier à nouveau|Verificar de nuevo
Saved report|Opgeslagen rapport|Gespeicherter Bericht|Rapport enregistré|Informe guardado
You’re viewing an earlier check. New updates may be missing.|Je ziet een eerdere controle. Nieuwe gegevens kunnen ontbreken.|Du siehst eine frühere Prüfung. Neue Einträge fehlen möglicherweise.|Vous consultez un ancien contrôle. Des mises à jour peuvent manquer.|Estás viendo una verificación anterior. Puede haber novedades.
Passed|Geslaagd|Bestanden|Réussi|Superado
Failed|Mislukt|Fehlgeschlagen|Échec|Fallido
Not checked|Niet gecontroleerd|Nicht geprüft|Non vérifié|Sin verificar
Not applicable|Niet van toepassing|Nicht zutreffend|Sans objet|No aplicable
Incomplete|Onvolledig|Unvollständig|Incomplet|Incompleto
All|Alle|Alle|Tous|Todos
Clear history|Geschiedenis wissen|Verlauf löschen|Effacer l’historique|Borrar historial
Delete saved report|Verwijder rapport|Bericht löschen|Supprimer le rapport|Eliminar informe
Search saved reports|Rapporten zoeken|Berichte durchsuchen|Rechercher un rapport|Buscar informes
Name, serial or product code|Naam, serie- of productnummer|Name, Serien- oder Produktnummer|Nom, numéro de série ou code|Nombre, serie o código de producto
No matching reports|Geen resultaten|Keine Treffer|Aucun résultat|Sin resultados
No checks yet|Nog geen controles|Noch keine Prüfungen|Aucun contrôle|Sin verificaciones
Show all reports|Alle rapporten tonen|Alle Berichte anzeigen|Voir tous les rapports|Ver todos los informes
Share report|Rapport delen|Bericht teilen|Partager le rapport|Compartir informe
Sharing options|Opties voor delen|Teilen|Options de partage|Opciones para compartir
Share this check|Deze controle delen|Prüfung teilen|Partager ce contrôle|Compartir verificación
Preview text summary|Samenvatting bekijken|Zusammenfassung ansehen|Aperçu du résumé|Vista previa del resumen
Share text summary|Samenvatting delen|Zusammenfassung teilen|Partager le résumé|Compartir resumen
Copy summary|Samenvatting kopiëren|Zusammenfassung kopieren|Copier le résumé|Copiar resumen
Share card and QR code|Kaart en QR-code delen|Karte und QR-Code teilen|Partager la carte et le code QR|Compartir tarjeta y código QR
Share image|Afbeelding delen|Bild teilen|Partager l’image|Compartir imagen
Share the full report|Volledig rapport delen|Ganzen Bericht teilen|Partager le rapport complet|Compartir informe completo
Share JSON report|JSON-rapport delen|JSON-Bericht teilen|Partager le rapport JSON|Compartir informe JSON
Share evidence file|Bewijsbestand delen|Nachweise teilen|Partager les preuves|Compartir pruebas
Open an evidence file|Bewijsbestand openen|Nachweisdatei öffnen|Ouvrir un fichier de preuves|Abrir archivo de pruebas
Choose evidence file|Bewijsbestand kiezen|Nachweisdatei wählen|Choisir un fichier de preuves|Elegir archivo de pruebas
Check saved evidence offline|Opgeslagen bewijs offline controleren|Nachweise offline prüfen|Vérifier les preuves hors ligne|Verificar pruebas sin conexión
Run offline check|Offline controleren|Offline prüfen|Vérifier hors ligne|Verificar sin conexión
Offline check · Limited result|Offline controle · Beperkt resultaat|Offline-Prüfung · Eingeschränkt|Hors ligne · Résultat limité|Sin conexión · Resultado limitado
Check signatures and history links on this phone. Offline checks can’t confirm public records, current permissions or newer updates.|Controleer handtekeningen en verbanden op deze telefoon. Offline zijn openbare gegevens, actuele rechten en updates niet te bevestigen.|Signaturen und Verknüpfungen auf diesem Gerät prüfen. Offline bleiben öffentliche Einträge, aktuelle Rechte und Updates unbestätigt.|Vérifiez les signatures et liens sur ce téléphone. Hors ligne, les données publiques, autorisations actuelles et nouveautés restent à confirmer.|Verifica firmas y enlaces en este teléfono. Sin conexión no se confirman registros públicos, permisos vigentes ni novedades.
About Passcheck|Over Passcheck|Über Passcheck|À propos de Passcheck|Acerca de Passcheck
What’s a product passport?|Wat is een productpaspoort?|Was ist ein Produktpass?|Qu’est-ce qu’un passeport produit ?|¿Qué es un pasaporte de producto?
Does a pass mean it’s genuine?|Is het product dan echt?|Ist das Produkt dann echt?|Le produit est-il authentique ?|¿Es auténtico el producto?
Where is my data sent?|Waar gaan mijn gegevens heen?|Wohin gehen meine Daten?|Où vont mes données ?|¿Adónde van mis datos?
Words you might see|Begrippenlijst|Glossar|Lexique|Glosario
What stays on my device?|Wat blijft op mijn apparaat?|Was bleibt auf dem Gerät?|Que garde mon appareil ?|¿Qué se guarda en el dispositivo?
Supported passports|Ondersteunde paspoorten|Unterstützte Pässe|Passeports compatibles|Pasaportes compatibles
Is this the latest record?|Is dit de laatste versie?|Ist das der neueste Stand?|Est-ce la dernière version ?|¿Es la última versión?
Cancel|Annuleren|Abbrechen|Annuler|Cancelar
Delete|Verwijderen|Löschen|Supprimer|Eliminar
Clear all history?|Alle geschiedenis wissen?|Verlauf löschen?|Effacer tout l’historique ?|¿Borrar todo el historial?
Delete this report?|Rapport verwijderen?|Bericht löschen?|Supprimer ce rapport ?|¿Eliminar este informe?
This removes the saved results from this device. Public records stay unchanged.|Hiermee verwijder je de opgeslagen resultaten van dit apparaat. Openbare gegevens blijven staan.|Die gespeicherten Ergebnisse werden von diesem Gerät gelöscht. Öffentliche Daten bleiben unverändert.|Les résultats enregistrés seront supprimés de cet appareil. Les données publiques resteront intactes.|Se borrarán los resultados guardados en este dispositivo. Los registros públicos no cambiarán.
No passport found|Geen paspoort gevonden|Kein Pass gefunden|Aucun passeport trouvé|No se encontró el pasaporte
Link not recognised|Link niet herkend|Link nicht erkannt|Lien non reconnu|Enlace no reconocido
Can’t reach the records|Gegevens onbereikbaar|Daten nicht erreichbar|Données inaccessibles|No se puede acceder a los registros
Try again|Opnieuw proberen|Erneut versuchen|Réessayer|Reintentar
Edit link or network|Link of netwerk aanpassen|Link oder Netzwerk ändern|Modifier le lien ou le réseau|Editar enlace o red
Enter a passport link from the product label. Copy the whole link, including the serial number if shown.|Gebruik de hele paspoortlink van het etiket, inclusief het serienummer als dat erbij staat.|Gib den ganzen Passlink vom Etikett ein, einschließlich der Seriennummer, falls vorhanden.|Copiez le lien complet du passeport sur l’étiquette avec le numéro de série s’il apparaît.|Copia el enlace completo del pasaporte de la etiqueta con el número de serie si aparece.
`
  .trim()
  .split('\n')
  .map(line => line.split('|'))
export const translations = new Map(rows.map(row => [row[0]!, row]))
export function translate(text: string, language: Language): string {
  if (language === 'en') return text
  const index = languages.indexOf(language)
  const direct = translations.get(text)?.[index]
  if (direct) return direct
  const sig = text.match(/^Checking signatures for (\d+) entr(?:y|ies)$/)
  if (sig) return translate('Digital signatures', language) + ' · ' + sig[1]
  const copy = text.match(/^Comparing public record (\d+) of (\d+)$/)
  if (copy) return translate('Compare copies of the records', language) + ' · ' + copy[1] + ' / ' + copy[2]
  const count = text.match(/^(\d+) (entries|entry)$/)
  if (count) return count[1] + ' ' + translate(count[2]!, language)
  const score = text.match(/^(\d+) of (\d+) passed$/)
  if (score) return score[1] + ' / ' + score[2] + ' ' + translate('Passed', language).toLowerCase()
  return text
}
