#![allow(clippy::result_large_err)]
#![allow(unexpected_cfgs)]

use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken, metadata::Metadata, token_interface::{Mint, TokenAccount, TokenInterface},
    
};

declare_id!("DaiwQDz8ABHQvmaYPtL9Kw5PNFcu25RHt3PJUY19iU4T");

#[program]
pub mod tokenlottery {
    use super::*;

    pub fn initialize_config(
        ctx: Context<Initialize>,
        start_time: u64,
        end_time: u64,
        ticket_price: u64,
    ) -> Result<()> {
        ctx.accounts.token_lottery.bump = ctx.bumps.token_lottery;
        ctx.accounts.token_lottery.start_time = start_time;
        ctx.accounts.token_lottery.end_time = end_time;
        ctx.accounts.token_lottery.ticket_price = ticket_price;
        ctx.accounts.token_lottery.authority = ctx.accounts.payer.key();
        ctx.accounts.token_lottery.total_tickets = 0;
        ctx.accounts.token_lottery.lottery_pot_amount = 0;
        ctx.accounts.token_lottery.randomness_account = Pubkey::default();
        ctx.accounts.token_lottery.winner_chosen = false;
        Ok(())
    }

    pub fn initialize_lottery(ctx: Context<InitializeLottery>) -> Result<()> {
        Ok(())
    }
}

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(
    init,
    space = 8 + Tokenlottery::INIT_SPACE,
    payer = payer,
    seeds = [b"token_lottery".as_ref()],
    bump
    )]
    pub token_lottery: Account<'info, Tokenlottery>,

    //Programs
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct InitializeLottery<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(
        init,
        payer = payer,
        mint::decimals = 0,
        mint::authority=collection_mint,
        mint::freeze_authority=collection_mint,
        seeds = [b"collection_mint".as_ref()],
        bump
    
    )]
    pub collection_mint: InterfaceAccount<'info, Mint>,

    #[account(
        init,
        payer = payer,
        token::mint = collection_mint,
        token::authority = payer,
        seeds = [b"collection_token_account".as_ref()],
        bump
    )]
    pub collection_token_account: InterfaceAccount<'info, TokenAccount>,

    #[account(
        mut,
        seeds = [
            b"metadata",
            token_metadata_program.key().as_ref(),
            collection_mint.key().as_ref()
        ],
        bump,
        seeds::program = token_metadata_program.key()
    )]
    ///CHECK: checked by metadata program

    pub metadata: UncheckedAccount<'info>,

    #[account(mut,
    seeds = [b"master_edition", token_metadata_program.key().as_ref(), collection_mint.key().as_ref(), b"edition".as_ref()],
    bump,
    seeds::program = token_metadata_program.key()
    )]
    ///CHECK: checked by metadata program
    pub master_edition: UncheckedAccount<'info>,

    //Programs
    pub system_program: Program<'info, System>,
    pub token_program: Interface<'info, TokenInterface>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub token_metadata_program: Program<'info, Metadata>,
}

#[account]
#[derive(InitSpace)]
pub struct Tokenlottery {
    pub bump: u8,
    pub winner: Pubkey,
    pub winner_chosen: bool,
    pub start_time: u64,
    pub end_time: u64,
    pub lottery_pot_amount: u64,
    pub total_tickets: u64,
    pub ticket_price: u64,
    pub authority: Pubkey,
    pub randomness_account: Pubkey,
}
