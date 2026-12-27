---
id: "fr/omnitron/files"
slug: "/fr/docs/omnitron/files"
title: "Espace de travail des fichiers"
description: "Parcourez, modifiez et transférez des fichiers entre les nœuds Omnitron via le même contrat audité Console et CLI."
locale: "fr"
canonicalId: "omnitron/files"
canonicalSha256: "22694c56932a3b14"
---

# Espace de travail des fichiers {#file-workspace}

Ouvrez **Fichiers** dans Console. Les panneaux **A** et **B** s'ouvrent tous deux sur le démon local. Chaque panneau peut contenir des onglets pour des emplacements locaux et distants. L'ouverture de Fichiers ne contacte aucun système de fichiers distant. Un nœud doit exécuter un démon Omnitron compatible. Après une mise à niveau d'un nœud ou un changement de politique, utilisez le bouton **Actualiser** du panneau pour recharger ses racines disponibles et la liste du répertoire. Les échecs de connexion et de permission restent visibles jusqu'à une nouvelle tentative réussie ; un nœud indisponible n'est pas traité comme un système de fichiers vide. Les opérations sur les fichiers utilisent le maillage Netron authentifié ; aucun serveur SFTP ni aucun identifiant SSH détenu par le navigateur n'est requis.

**Local désigne l'hôte du démon.** L'envoi et le téléchargement font référence à l'ordinateur exécutant votre navigateur. La sélection d'un projet ne restreint pas les droits sur le système de fichiers : il s'agit d'un espace de travail d'administrateur.

## Commencer par un emplacement {#start-with-a-location}

1. Pour travailler localement, naviguez immédiatement dans l'un ou l'autre panneau. Pour ouvrir un autre emplacement, appuyez sur **+** dans ce panneau et choisissez un nœud. Pour comparer deux répertoires sur le même nœud, choisissez de nouveau ce nœud. Échap annule l'opération sans ouvrir d'onglet ni lire le système de fichiers distant.
2. Un nœud qui exporte une seule zone de fichiers l'ouvre directement. Le **Système de fichiers** par défaut correspond à `/` sur l'hôte du démon, dans la limite de ses permissions système. Si un nœud exporte plusieurs zones, choisissez-en une ; les zones en lecture seule sont indiquées. L'onglet conserve son nœud, sa zone et son historique de répertoires. Pour changer de nœud ou de zone, ouvrez un autre onglet. Si l'accès à une zone est révoqué, l'onglet le signale et ne bascule pas vers une autre zone.
3. Ouvrez un répertoire via son nom, Entrée ou Droite. Chaque liste hors racine inclut **..** ; Entrée dessus ou Gauche revient au parent. La ligne parente reste disponible dans les répertoires vides ou filtrés et n'est jamais une cible de sélection ou de modification. Utilisez le fil d'Ariane du chemin, Précédent/Suivant, Parent ou l'éditeur de chemin pour naviguer. Chaque panneau prend en charge huit onglets navigables indépendamment.
4. Sélectionnez des entrées avec les cases à cocher ou Espace ; Maj+clic sélectionne une plage. La barre d'outils de navigation compacte maintient la direction de copie visible sous la forme **A → B** ou **B → A**, avec des actions à icône nommées pour Nouveau dossier, Téléverser et le focus du panneau. Copier vérifie la source et la destination exactes avant de démarrer une tâche sur le démon.
5. Ouvrez **Transferts** pour consulter la phase, la progression en fichiers/octets, le chemin actuel, les échecs ainsi que Pause/Reprendre/Annuler. Pour un répertoire sélectionné, la boîte de dialogue de copie propose également Archive et Empaqueter et restaurer. La file d'attente distingue l'instantané source, l'encodage, le transfert d'octets encodés, la restauration et la publication ; les octets transférés seuls ne signifient pas que la destination est prête.

Sur les fenêtres étroites, le sélecteur A/B affiche un panneau à la fois sans fermer l'autre panneau. Sur les fenêtres plus larges, faites glisser le séparateur, ou donnez-lui le focus et appuyez sur Gauche/Droite, pour ajuster les largeurs. Les listes défilent à l'intérieur du panneau. Les pages de répertoire contiennent jusqu'à 200 entrées ; **Charger les 200 entrées suivantes** étend la liste actuelle. Le filtrage et le tri s'appliquent aux entrées chargées ; les répertoires sont triés en premier. Les entrées cachées sont accessibles depuis le menu du panneau.

| Raccourci, lorsque le focus est dans un panneau | Action |
| --- | --- |
| Tab / Maj+Tab | Basculer entre les panneaux de fichiers, après être entré au clavier ou au pointeur |
| Échap | Basculer entre la liste et les outils du panneau ; Tab dans les outils suit les contrôles normaux |
| F6 / Maj+F6 | Quitter le panneau vers la région Console suivante/précédente |
| Entrée / Espace | Ouvrir / sélectionner l'entrée ciblée |
| Gauche / Droite | Répertoire parent / ouvrir le répertoire ciblé |
| Haut / Bas | Déplacer le focus de ligne |
| Alt+Gauche / Alt+Droite / Alt+Haut | Précédent / suivant / parent |
| Ctrl/Commande+L | Modifier le chemin relatif à la racine |
| F2 / F4 / F5 | Renommer / modifier / vérifier la copie vers l'autre panneau |
| Suppr | Vérifier le déplacement des entrées sélectionnées vers la corbeille |

L'entrée au clavier depuis la barre latérale arrive sur la même cible de focus de liste que l'entrée au pointeur. Cliquer sur un champ ou un sélecteur conserve le comportement de saisie natif ; les boîtes de dialogue et l'éditeur gèrent leurs propres touches. Le curseur actif n'est affiché que dans le panneau auquel il appartient, indépendamment des fichiers sélectionnés. Maintenir les touches de navigation enfoncées répète le déplacement de ligne.

Les menus de panneau fournissent également Nouveau fichier, Nouveau dossier, Téléverser, Télécharger et Restaurer depuis la corbeille. Les liens symboliques sont affichés mais ne sont pas suivis ; naviguez vers le chemin cible réel. Les fichiers spéciaux, sockets et périphériques ne sont pas ouverts comme du contenu standard.

## Modifier sans perdre la modification d'un autre auteur {#edit-without-losing-another-writers-change}

L'éditeur se charge à la demande et prend en charge les fichiers UTF-8 jusqu'à 1 Mio, huit tampons, le rechercher/remplacer, l'annulation, les numéros de ligne et la coloration JSON/JavaScript/TypeScript. Ctrl/Commande+S enregistre un tampon modifié accessible en écriture. Les changements de thème, de retour à la ligne, d'étiquette de langage et de lecture seule préservent l'instance CodeMirror, le curseur et l'historique d'annulation. L'éditeur place le focus sur le document actif, expose la ligne/colonne ainsi que la longueur de sélection, et propose un contrôle de retour à la ligne pour les lignes longues. F6 parcourt les onglets, les outils et le document dans la boîte de dialogue ; Échap permet de réduire l'éditeur sans supprimer les tampons. Les tampons restent en mémoire lorsque l'éditeur est réduit ou que vous naviguez vers une autre section de Console ; un déchargement de la page avertit en cas de tampons non enregistrés. Ils sont effacés à la déconnexion et ne sont pas stockés dans le stockage du navigateur.

L'enregistrement nécessite la version renvoyée par la lecture. Une version obsolète est rejetée, laissant le tampon intact. **Enregistrer une copie** crée un nom de fichier différent sans écrasement. **Recharger** demande une confirmation avant de remplacer le tampon actuel. La fermeture d'un tampon modifié non enregistré requiert une confirmation. Renommer un fichier ou son parent dans l'espace de travail met à jour les emplacements des tampons ouverts sans perdre le texte non enregistré ; une version déjà obsolète reste obsolète. Le BOM UTF-8 et les fins de ligne uniformes LF/CRLF/CR sont préservés. Les fins de ligne mixtes sont prévisualisées en lecture seule. Les données binaires et les fichiers plus volumineux passent plutôt par les transferts ou le téléchargement.

Un fichier régulier préparé en zone temporaire est synchronisé avant sa publication atomique. Les fichiers texte existants conservent le propriétaire/groupe et les bits de permission de base. Les ACL, les attributs étendus, la disposition éparse (sparse) et les relations de liens physiques (hard links) ne sont pas préservés lors du remplacement ou de la copie de texte. Les vérifications de version sérialisent les écritures Omnitron ; elles ne constituent pas une opération compare-and-swap au niveau du système d'exploitation vis-à-vis de processus sans lien. Évitez de modifier un fichier simultanément via un autre programme privilégié.

## Configurer l'accès par nœud {#configure-access-per-node}

L'export `/` par défaut n'élève pas les privilèges du démon vers root. Les répertoires et fichiers illisibles renvoient des erreurs de permission. Configurez chaque nœud indépendamment dans `~/.omnitron/config.json`, redémarrez-le via votre déploiement contrôlé habituel, et inspectez **Fichiers → Nœud → Racine**. Fusionnez le champ `files` dans l'objet JSON existant ; conservez son rôle ainsi que ses paramètres d'authentification et de transport. Il s'agit d'une configuration du démon, et non d'un bloc `daemon` dans le fichier `omnitron.config.ts` d'un projet.

```json
{
  "files": {
    "enabled": true,
    "roots": [
      { "id": "projects", "label": "Projects", "path": "/srv/projects", "protectedPaths": ["production/shared-data"] },
      { "id": "logs", "label": "Logs", "path": "/var/log", "readOnly": true }
    ]
  }
}
```

| Configuration | Effet |
| --- | --- |
| `files` omis, ou `files: { enabled: true }` | Accès administrateur à la racine `/` du système de fichiers |
| `files.roots: [...]` | Remplace la valeur par défaut par des exports explicites, jusqu'à 32 racines |
| `readOnly: true` sur une racine | Refuse la modification, les téléversements, la destination de copie, le renommage, la mise à la corbeille et la restauration |
| `files.roots: []` ou `files.enabled: false` | N'exporte aucun répertoire |

Les ID de racine sont des identifiants d'API stables ; les étiquettes relèvent de la présentation. Les chemins doivent être absolus. Les chemins de requête relatifs à la racine rejettent la traversée de répertoires, les noms de zone temporaire réservés, les caractères de contrôle et les composants de liens symboliques. Les racines sont épinglées à leur chemin canonique et à l'identité du système de fichiers pour toute la durée de vie du démon. Modifier un répertoire épinglé nécessite une révision de la configuration et un redémarrage. Ces contrôles contraignent les clients de l'API ; ils ne forment pas un bac à sable système contre un processus local privilégié exploitant une course au remplacement de répertoire. Utilisez des identités système ou une isolation de montage pour les charges de travail locales hostiles.

La sécurité structurelle est appliquée sur chaque nœud, indépendamment de Console. La racine exportée et les répertoires critiques fixes de l'hôte (y compris `/etc`, `/usr`, `/var`, `/System` et `/Users` sur macOS, ainsi que leurs alias structurels et sous-répertoires) ne peuvent être ni renommés ni déplacés vers la corbeille. Ajoutez `protectedPaths` à une racine pour les entrées propres à une application, en utilisant des chemins relatifs à la racine. Une entrée protégée et ses ancêtres ne peuvent pas être déplacés ; les enfants ordinaires restent explorables, modifiables et renommables selon les permissions existantes de la racine. Il s'agit d'une protection structurelle, et non d'un verrouillage global en écriture du système de fichiers ni d'un bac à sable système. Les chemins personnalisés s'ajoutent aux garde-fous fixes.

Le renommage modifie un seul nom au sein du même répertoire parent. L'interface utilisateur comme le nœud rejettent les noms vides ou réservés, les barres obliques, les caractères de contrôle et les noms dépassant 255 octets UTF-8. Le formulaire valide avant l'envoi ; les requêtes directes via API/CLI subissent les mêmes vérifications sur le nœud. Le champ `protectedPaths` renvoyé avec les racines est une projection informative pour l'interface utilisateur, pas une autorisation. Les nœuds plus anciens nécessitent une mise à jour du backend pour appliquer la nouvelle politique.

Les écritures temporaires et la corbeille récupérable résident dans un répertoire privé `.omnitron-files` situé dans le répertoire parent de l'élément, sur le système de fichiers de destination. Ce répertoire doit appartenir à l'utilisateur du démon et avoir le mode 0700. Il est masqué dans les listes et ne peut pas être adressé via l'API. Cela permet d'exporter `/` sans nécessiter de permission d'écriture à la racine `/` et évite les problèmes de renommage atomique entre systèmes de fichiers.

## Protocole de transfert et reprise {#transfer-protocol-and-recovery}

`OmnitronFiles` est le service destiné aux utilisateurs, partagé par Console et la CLI. Chaque méthode publique requiert le rôle `admin` ; les appels sensibles revalident la session utilisateur actuelle indépendamment de l'autorisation de transport mise en cache. Les lectures de contenu et les intentions d'écriture sont auditées. La persistance requise des intentions échoue de manière sécurisée. Le contenu des fichiers et les charges utiles des blocs ne sont pas inscrits dans les détails d'audit.

`OmnitronFileNode` est le point de terminaison maillé authentifié. Il exige une identité `service_role` signée avec un sujet `mesh:` et n'accepte que l'union typée des requêtes de fichiers v1, jamais de noms RPC arbitraires ni de commandes shell. Le pair du plan de contrôle cloisonne l'identité de l'acteur dans son propre espace de noms ; les reçus de téléversement et la corbeille appartiennent à cet acteur. Le nœud maître résout les identifiants de nœuds enregistrés via le `SlaveConnector` existant. Les identifiants humains de navigateur ne peuvent pas appeler ce point de terminaison interne. Le transport TCP de la flotte transporte l'identité vérifiée du pair dans le même contexte d'invocation que celui utilisé par les gardes de service et l'audit ; toute identité manquante échoue de manière sécurisée.

L'admission du téléversement dispose d'une clé d'idempotence générée par l'appelant, persistée avant la requête d'initialisation distante afin qu'une réponse perdue n'alloue pas une autre session. Une copie crée d'abord un manifeste borné, puis transfère un bloc vérifié à la fois. Le nœud récepteur synchronise les octets avant de faire progresser son acquittement durable. Les trames dupliquées ne sont acceptées que lorsque leur contenu correspond à celui déjà acquitté. SHA-256 protège chaque bloc ; la validation finale enregistre le hachage complet de la destination. La publication d'un fichier standard utilise un lien sans écrasement depuis la zone de préparation privée, de sorte que les fichiers partiels ne sont pas visibles sous leur nom définitif. Une réponse de validation perdue est réconciliée avec l'inode de destination et le reçu enregistrés, plutôt que répétée aveuglément comme une nouvelle copie.

Le transport actuel utilise des trames base64 de 256 Kio sur le RPC Netron existant. Il offre une mémoire bornée et une contre-pression explicite, avec un surcoût d'encodage d'environ un tiers. Les octets échangés entre nœuds transitent actuellement par le démon coordinateur, et non par le navigateur. Les flux binaires directs entre pairs et les voies de transfert parallèles adaptatives sont des optimisations futures du protocole, pas des garanties actuelles.

Le coordinateur persiste les manifestes et la progression dans le magasin d'état existant du démon. Les tâches redémarrées passent à l'état **interrompu** et nécessitent une reprise explicite. Les nouvelles tâches persistent leur requête d'origine, de sorte qu'une reprise explicite puisse réessayer une planification interrompue. Les anciennes tâches dépourvues de cette requête exigent une nouvelle copie. Un plan d'archive déjà enregistré réutilise toujours son instantané immuable admis, plutôt que de recapturer silencieusement des fichiers sources modifiés. La mise en pause prend effet au point de contrôle suivant ; le bloc en cours de transit peut se terminer. L'autorité courante est revérifiée pendant la planification et entre les blocs de transfert. L'annulation supprime la zone de préparation inachevée lorsque son issue est connue ; elle n'annule jamais les fichiers déjà publiés. Une validation ambiguë doit être réconciliée avant toute annulation.

En mode **Fichiers** ordinaire, les fichiers de destination existants ne sont jamais écrasés et les répertoires existants peuvent recevoir des entrées copiées supplémentaires. La copie est une opération fichier par fichier, et non un instantané transactionnel de l'arborescence : les modifications à la source font échouer la vérification de version du fichier concerné, tandis que les fichiers déjà terminés restent en place. La modification d'un répertoire source après la création du manifeste ne transforme pas ce dernier en miroir en temps réel.

| Limite | Valeur actuelle |
| --- | --- |
| Éditeur de texte | 1 Mio UTF-8, 8 tampons navigateur |
| Répertoire | 10 000 entrées ; 200 par page |
| Manifeste de copie | 200 sources sélectionnées, 10 000 entrées, 32 composants de chemin |
| Charge utile de fichier / copie | 100 Gio |
| Tâches simultanées du coordinateur | 4 |
| Préparation / restauration d'archives par nœud | 2 / 2 |
| Requêtes simultanées par nœud / écritures inachevées | 32 / 32 |
| Tâches conservées | 100 ; les tâches terminées/annulées avec nettoyage confirmé libèrent de la place |
| Reçus de téléversement/corbeille par nœud | 1 000 chacun ; les écritures inachevées et les éléments en corbeille non restaurés n'expirent jamais automatiquement |
| Téléchargement portable par navigateur | 32 Mio ; utilisez la CLI pour les fichiers plus volumineux |

Le coordinateur n'acquitte les reçus finaux qu'après avoir persisté son curseur suivant ; cela libère de la capacité de reçus sans supprimer les fichiers publiés. Les téléversements depuis le navigateur et la CLI acquittent après réception d'une validation réussie. Les reçus terminés ou abandonnés non acquittés peuvent être récupérés après 30 jours lorsque le journal est plein. Les reçus de corbeille restaurés peuvent être récupérés lorsqu'il est plein. Atteindre la limite sans enregistrements récupérables échoue explicitement ; les fichiers ne sont pas purgés silencieusement. La restauration réconcilie un déplacement ayant réussi avant l'échec de l'acquittement dans le journal, en utilisant l'identité d'origine du système de fichiers ; une destination sans lien reste un conflit. La corbeille consomme de l'espace disque jusqu'à sa restauration ou son traitement par un administrateur en dehors de l'espace de travail. La purge définitive et les quotas disque configurables ne sont pas encore implémentés. N'utilisez pas l'espace de travail comme système de sauvegarde.

La progression du téléversement ou du téléchargement dans le navigateur appartient à cette page ; la quitter ou la fermer peut interrompre ces opérations. Les transferts de nœud à nœud sont gérés par le démon. Après qu'un téléversement depuis le navigateur a perdu sa réponse de publication, inspectez le reçu affiché avant de réessayer. Ne supposez pas qu'une erreur réseau signifie qu'aucun fichier n'a été publié.

## Copier un répertoire via une archive {#copy-a-directory-through-an-archive}

Sélectionnez exactement un répertoire, choisissez la destination de l'autre panneau et ouvrez Copier.
Le mode de sortie est explicite :

| Mode | Résultat |
| --- | --- |
| **Fichiers** | Copie récursive ordinaire ; chaque fichier est publié séparément |
| **Archive** | Un nouveau fichier d'archive à la destination, sans extraction |
| **Empaqueter et restaurer** | Une archive source transférée et vérifiée, puis restaurée dans un nouveau dossier de destination |

Le sélecteur de format apparaît après une sonde des capacités sur les nœuds choisis. Les adaptateurs pris en charge couvrent TAR, TAR avec gzip/bzip2/xz/Zstandard, ZIP et 7-Zip lorsque les codecs requis réussissent leur sonde. La disponibilité de l'archivage est vérifiée sur la source ; la restauration nécessite également le décodeur sur la destination. La sonde de destination actuelle exige une paire encodeur/décodeur locale fonctionnelle ; les installations disposant uniquement d'un décodeur ne sont pas annoncées. 7-Zip ne produit actuellement que des fichiers d'archive. Les formats ne sont jamais déduits des extensions de fichiers ni affichés comme disponibles simplement parce qu'un exécutable existe. Le nom de fichier d'archive choisi doit se terminer par l'extension du format ; un dossier restauré utilise un nom simple validé. Les capacités indiquent leur heure d'observation et peuvent être relancées après l'indisponibilité d'un nœud ; la copie ordinaire reste disponible.

La source crée un instantané privé accompagné d'un manifeste borné, vérifie chaque fichier et revérifie l'arborescence avant l'encodage. Seuls les fichiers standards et les répertoires sont acceptés : aucun lien symbolique, périphérique, racine exportée ni arborescence structurelle protégée. Les limites sont de 10 000 entrées, 32 composants de chemin et 100 Gio chacun pour les octets sources et les octets encodés. Le stockage de l'instantané source et les données encodées consomment du disque jusqu'à l'achèvement ou l'annulation. La mise en pause arrête le travail du coordinateur aux points de contrôle ; les tâches d'instantané ou de restauration déjà admises sur un nœud peuvent se terminer. Les tâches d'archivage natives actives bloquent également la passation du backend ; l'arrêt les annule et les draine avant de libérer leur journal. L'annulation demande le nettoyage et préserve une publication non résolue pour une reprise explicite.

Les fichiers d'archive utilisent le reçu habituel de publication atomique de fichier. Les répertoires restaurés utilisent une réservation exclusive de destination et les identités enregistrées du système de fichiers : les entrées existantes ne sont jamais remplacées et le dossier peut devenir visible pendant que son contenu vérifié est publié. Il ne s'agit **pas** d'un renommage atomique d'arborescence. La file d'attente signale une publication incomplète ; Reprendre réconcilie le même reçu plutôt que de démarrer une autre copie. Les consommateurs doivent attendre l'état **terminé** avant d'utiliser ce dossier. Les utilitaires d'archivage émettent uniquement des octets ; ils ne choisissent pas les chemins du système de fichiers ni n'extraient les entrées d'archive dans des répertoires publics. Le manifeste admis détermine les chemins, les longueurs et les hachages. Les fichiers restaurés conservent les bits de permission de base du manifeste. L'encodage d'archive portable préserve les bits exécutable/groupe/autres tout en garantissant la lecture propriétaire pour les fichiers et la lecture/écriture/parcours propriétaire pour les répertoires ; la propriété, les ACL et les attributs étendus ne sont pas transportés.

Si la copie ou l'annulation est terminée mais que la suppression de l'instantané source ou le nettoyage du reçu de destination ne peut être confirmé, le résultat reste terminé/annulé avec **nettoyage en attente**. **Réessayer le nettoyage** (CLI `files resume`) ne réessaie que ce nettoyage. Cela ne répète pas le transfert et n'écrase pas la destination. Ces tâches sont conservées jusqu'à confirmation du nettoyage.

## CLI {#cli}

`omnitron files` utilise le même service. Toutes les commandes prennent en charge le mode global `--json`. La CLI locale dispose de l'identité de socket locale de confiance ; elle n'hérite pas du compte navigateur, de sorte que la propriété de ses transferts et de sa corbeille est distincte.

```bash
omnitron --json files roots --node local
omnitron --json files list srv --node local --root system
omnitron --json files stat srv/project/config.json --root system
omnitron --json files read srv/project/config.json --root system
omnitron --json files copy srv/project --root system \
  --to-node <registered-node-id> --to-root system --to-path srv/staging
omnitron --json files archive-formats --node <source-node> --to-node <destination-node>
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output archive --archive-name project.tar.gz
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output directory --archive-name restored-project
omnitron --json files transfers
omnitron --json files pause <transfer-id>
omnitron --json files resume <transfer-id>
omnitron --json files cancel <transfer-id>
```

`files list --after <name> --revision <version>` demande la page suivante du répertoire. `files save <path> --from <local-file> --version <version>` effectue un enregistrement vérifié ; `--version new` crée sans remplacement. Un appel réussi à `omnitron --json files save` renvoie les métadonnées du fichier avec sa nouvelle révision. Utilisez cette révision pour la prochaine modification vérifiée. `files rename <path> --to <root-relative-path> --version <version>` et `files trash <path> --version <version>` exigent une version observée explicite ; la destination du renommage doit conserver le même répertoire parent. Utilisez `files trash-list --root <id>` et `files restore <trash-id> --node <id>` pour la récupération. `files mkdir <path> --root <id>` crée un répertoire.

`files upload <path> --from <local-file> --root <id>` diffuse des blocs vérifiés en flux continu. `files download <path> --to <new-local-file> --root <id>` prépare localement le fichier et refuse l'écrasement. Après un téléversement ambigu, `files upload-status <id>`, `files upload-finish <id>` et `files upload-abort <id>` inspectent ou réconcilient son reçu sur le `--node` sélectionné. La finalisation ne peut pas publier des données incomplètes ; l'abandon ne peut pas supprimer un reçu en cours de validation non résolu.

## Clients API typés {#typed-api-clients}

Le même service authentifié est accessible via `IOmnitronFilesService` depuis `@omnitron-dev/omnitron/dto/services`. Obtenez son proxy `OmnitronFiles` via votre connexion Netron authentifiée existante ; les appels humains exigent la même session administrateur active que Console. N'appelez pas directement le point de terminaison maillé interne.

```typescript
import type {
  IOmnitronFilesService,
  FileLocation,
  FileArchiveFormat,
  FileArchiveOptions,
  FileTransfer,
} from '@omnitron-dev/omnitron/dto/services';

async function copyFolder(
  files: IOmnitronFilesService,
  source: FileLocation,
  destination: FileLocation,
  format: FileArchiveFormat,
  name: string,
  output: FileArchiveOptions['output'],
): Promise<FileTransfer> {
  const entry = await files.stat(source);
  if (entry.kind !== 'directory') throw new Error('Select one directory');
  const capabilities = await files.archiveFormats({
    nodeId: source.nodeId, destinationNodeId: destination.nodeId,
  });
  if (!capabilities.formats.some(item => item.format === format && item.outputs.includes(output))) {
    throw new Error('The selected node pair does not support this format and output');
  }
  return files.copy({
    sources: [{ ...source, version: entry.version }],
    destination,
    archive: { format, name, output },
  });
}
```

La tâche renvoyée est un résultat d'admission, pas un reçu d'achèvement. Lisez `transfers` et utilisez `controlTransfer` pour mettre en pause, reprendre ou annuler. Attendez l'état **terminé** et inspectez `cleanupPending` séparément ; `bytes === totalBytes` ne confirme ni la restauration ni la publication. Les capacités pouvant changer après observation, l'admission et l'exécution valident de nouveau le format sélectionné.

| Contrat | Signification |
| --- | --- |
| `FileLocation` | Nœud enregistré, racine exportée et chemin relatif à la racine |
| `FileRoot`, `FileEntry` | Politique de racine et métadonnées/version observées ; les métadonnées ne confèrent aucune autorité |
| `FileDocument` | Contenu UTF-8 borné, BOM et version utilisés pour les enregistrements vérifiés |
| `FileArchiveCapabilities` | Formats observés du nœud, modes de sortie pris en charge et limitations |
| `FileTransfer` | Phase durable, progression, preuve de publication, erreurs et état du nettoyage |

`FILE_ARCHIVE_FORMATS` répertorie les formats du protocole ; cela ne garantit pas qu'ils soient installés sur un nœud. `fileNameError` et `fileStructureError` fournissent une validation indicative pour l'interface utilisateur ; le nœud applique indépendamment les contrôles de nommage, structurels et d'autorisation.

## Références de conception et points d'extension {#design-references-and-extension-points}

Le modèle d'interaction compare des gestionnaires représentatifs dans des environnements de bureau, de terminal et de navigateur ; il ne prétend pas dresser un inventaire de tous les gestionnaires de fichiers.

| Référence | Principe appliqué |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) et [file d'attente de transfert](https://winscp.net/eng/docs/ui_queue) | Volets indépendants, source et destination explicites, progression en arrière-plan |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Opérations à deux panneaux et travail de serveur à serveur |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Navigation clavier productive et édition intégrée |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Onglets, navigation rapide et affichage progressif des détails |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Clarté source/destination et vues indépendantes |
| [File Browser](https://github.com/filebrowser/filebrowser) et [Filestash](https://www.filestash.app/sftp-client.html) | Un espace de travail dans le navigateur combinant navigation, transfert et édition |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Identité distante visible pendant l'édition |

Prism fournit les onglets avec contrôles de fermeture individuels, les zones d'affichage de tableaux, les boîtes de dialogue de confirmation, le thème et la mise en page de l'application. MUI fournit les tableaux, les menus, les fils d'Ariane, les boîtes de dialogue adaptatives et les contrôles accessibles. CodeMirror fournit le moteur d'édition de code chargé à la demande plutôt qu'un second éditeur de texte enrichi. Aucun package partagé Titan/Prism n'est reconstruit pour ajouter l'espace de travail.

Les évolutions futures sont délibérément séparées du contrat v1 : transfert binaire authentifié direct, réconciliation persistante des téléversements depuis le navigateur, comparaison et synchronisation de répertoires, recherche indexée récursive, rétention et quotas configurables pour la corbeille, codecs de prévisualisation plus riches et autorisations d'agent déléguées facultatives par racine. L'accès d'un agent doit être une atténuation explicite de l'autorité humaine, et non un jeton d'administration transmis à un SDK de fournisseur. Consultez [l'architecture des agents](./agents.md) et [les accès](./access.md).

Les instantanés d'archive actifs et les tâches de restauration bloquent le transfert de relais du backend jusqu'à leur finalisation. L'arrêt du démon annule et vide leurs sous-processus avant de fermer le stockage intermédiaire privé.
