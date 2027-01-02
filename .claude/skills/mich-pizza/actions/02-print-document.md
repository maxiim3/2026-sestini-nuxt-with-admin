# 02 - Créer un flyer ou une affiche

Produit un document imprimable à partir des données publiées du site.

## Input

Le type de document, et si besoin son format, sa langue et ses textes.

## Process

1. Vérifie que les données du document (carte, pizza du moment, exceptions, messages) sont publiées.
   - Donnée absente ou en brouillon : arrête-toi et fais d'abord publier le contenu, car un brouillon n'apparaît pas à l'impression.
   - Congés : il faut l'exception `closed` et son message.
   - Événement : il faut l'exception `relocated` ou `extra`.
2. Appelle `get_print_document` sans argument pour lister les modèles et leurs paramètres.
3. Appelle `get_print_document` avec les paramètres du document.
   - `model` : le modèle choisi dans la liste.
   - `format` : A5 pour un flyer, A4 ou A3 pour une affiche.
   - `orientation` : celle du document.
   - `theme` : `clair` pour imprimer au bureau, `sombre` pour une affiche à l'écran ou chez l'imprimeur.
   - `lang` : la langue du document.
   - `params` : par exemple `{ exception: "<id>" }`, `{ from, to }`, `{ message: "none" }` ou `{ title, body }`.
4. Donne l'URL à l'utilisateur, avec son bouton « Imprimer / Enregistrer en PDF ».
   - PDF demandé : produis-le avec un navigateur headless, par `emulateMedia({ media: 'print' })`, l'attente de `[data-print-ready="1"]`, puis `page.pdf({ preferCSSPageSize: true, printBackground: true })`.
   - PDF de plus d'une page : corrige les paramètres, puis reprends à l'étape 3.

## Output

L'URL du document, ou un PDF d'une seule page.
