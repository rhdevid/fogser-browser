package id.biz.aurvezly.fogser

import android.os.Bundle

class MainActivity : WryActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
    }

    companion object {
        init {
            System.loadLibrary("fogser_mobile")
        }
    }
}
