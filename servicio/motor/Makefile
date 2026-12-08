# NeuroFit AI :: compilación del motor (NASM + ld, Linux x86-64 / WSL2)
#   sudo apt install nasm      (una sola vez)
#   make                       -> genera libneurofit.so
ASMFLAGS = -f elf64 -g

libneurofit.so: neurofit.o
	ld -shared -o $@ $<

neurofit.o: neurofit.asm
	nasm $(ASMFLAGS) $< -o $@

clean:
	rm -f neurofit.o libneurofit.so

.PHONY: clean
