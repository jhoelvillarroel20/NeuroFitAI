#!/usr/bin/env bash
# Compila la documentación de NeuroFit AI (3 pasadas para índices y referencias cruzadas).
# Requiere: texlive-latex-recommended texlive-latex-extra texlive-fonts-recommended texlive-lang-spanish texlive-pictures
# En Windows: subir esta carpeta a Overleaf y compilar main.tex con pdfLaTeX.
set -e
cd "$(dirname "$0")"
for i in 1 2 3; do pdflatex -interaction=nonstopmode main.tex > /dev/null; done
cp main.pdf ../NeuroFitAI_Documentacion.pdf
echo "Listo: docs/NeuroFitAI_Documentacion.pdf"
