import { Injectable } from '@nestjs/common';
import { envs } from 'src/config';
import * as Stripe from 'stripe';
import { PaymentSessionDto } from './dto/payment-session.dto';
import { Request, Response } from 'express';

@Injectable()
export class PaymentsService {

    private readonly stripe = new Stripe(envs.stripeSecret)

    async createPaymentSession(paymenSessionDto: PaymentSessionDto) {

        const { currency, items, orderId } = paymenSessionDto

        const lineItems = items.map( item => {
            return {
                price_data: {
                    currency: currency,
                    product_data: {
                        name: item.name
                    },
                    unit_amount: Math.round( item.price * 100 )
                },
                quantity: item.quantity
            }
        })

        const session = await this.stripe.checkout.sessions.create({
            // Colocar aqui el id de mi orden
            payment_intent_data: {
                metadata: {
                    //Esta es mi metadata del id de la orden de mi bd
                    orderId: orderId
                }
            },

            line_items: lineItems,
            /* line_items: [
                {
                    price_data: {
                        currency: 'usd',
                        product_data: {
                            name: 'T-shirt-ejemplo'
                        },
                        unit_amount: 2000, //20 dolares equivale a 2000/100 = 20.00 
                    },
                    quantity: 2
                }
            ], */
            mode: 'payment',
            success_url: envs.stripeSuccessUrl,
            cancel_url:  envs.stripeCancelUrl
        });

        return session;
    }

    async stripeWebhook( req: Request , res: Response) {
        const sig = req.headers['stripe-signature'];

        //console.log({sig})

        let event

        // Testing with cli stripe ("https://dashboard.stripe.com/")
        // const endpointSecret = "whsec_hXMjOAPSggNF1ChJgdY6vJSIHm3bI4WL";

        // Real en producción with hookdeck ("https://dashboard.hookdeck.com/") temporal proporcionado por Stripe ("https://dashboard.stripe.com/acct_1UffE2DRjfijr3HV/test/workbench/webhooks/we_1UgXaEDRjfijr3HVegBdkqmW?fromWizard=true")
        const endpointSecret = envs.stripeEndpointSecret

        try {
            event = this.stripe.webhooks.constructEvent(req['rawBody'], sig!, endpointSecret);
        } catch (error) {
            res.status(400).send(`Webhook Error: ${error.message}`);
            return;
        }

        // console.log({ event })

        switch( event.type ) {
            case 'charge.succeeded':

                const chargeSucceeded = event.data.object;

                //TODO: Llamar microservice
                console.log({
                    metadata: chargeSucceeded.metadata,
                    orderId: chargeSucceeded.metadata.orderId
                })
                break;
            default: 
                console.log(`Event ${event.type} not handled`)
        }

        return res.status(200).json({sig});
    }

}
