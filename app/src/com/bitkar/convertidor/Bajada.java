package com.bitkar.convertidor;

/** Algo que se está bajando y se puede cortar. */
abstract class Bajada extends Thread {
    Bajada(String nombre) { super(nombre); }
    abstract void cancelar();
}
